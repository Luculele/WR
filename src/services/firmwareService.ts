import { executeQuery } from '../utils/db';
import { logger } from '@/utils/logger';
import { compileArduinoSketch } from '@/utils/arduinoCompiler';
import fs from 'fs';
import path from 'path';
import os from 'os';
import fsPromises from 'fs/promises';
import { execPromise } from '../utils/execPromise';

export interface FirmwareBinary {
  id: number;
  version: string;
  data: Buffer | null;
  uploaded_at: Date;
  name: string;
  compiled_binary: Buffer | null;
  has_source?: boolean;
  has_compiled?: boolean;
}

export interface StationFirmwareCommand {
  station_id: string;
  upgrade_needed: boolean;
  commands: any;
  last_updated: Date;
  firmware_id: number | null;
}

export interface WeatherStation {
  id: string;
  name: string;
  current_firmware_version?: string;
}

export async function uploadFirmware(
  version: string,
  name: string,
  fileData: Buffer,
  isCompiled: boolean
): Promise<FirmwareBinary> {
  try {
    let compiledBinary: Buffer | null = null;

    // If it's already a compiled binary, just use it directly
    if (isCompiled) {
      compiledBinary = fileData;
    } else {
      // Create build directory structure in the expected location
      const buildDir = `/var/www/firmware/builds/${version}`;
      await fs.promises.mkdir(buildDir, { recursive: true });

      try {
        // Save the content to a sketch file with the same name as the directory
        const sketchFile = path.join(buildDir, `${version}.ino`);
        await fs.promises.writeFile(sketchFile, fileData);

        logger.info(`Compiling firmware at ${sketchFile}`);
        
        // Compile the firmware with a timeout of 60 seconds
        const compilePromise = execPromise(
          `arduino-cli compile --fqbn esp32:esp32:esp32 --output-dir "${buildDir}" "${sketchFile}"`
        );
        
        // Set a timeout for the compilation process
        const timeoutPromise = new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Compilation timed out after 120 seconds')), 120000);
        });
        
        // Race the compilation against the timeout
        const { stdout, stderr } = await Promise.race([compilePromise, timeoutPromise]) as any;
        
        logger.info(`Compilation completed. stdout: ${stdout}`);
        if (stderr) {
          logger.warn(`Compilation stderr: ${stderr}`);
        }
        
        // Get the compiled binary path
        const binaryPath = path.join(buildDir, `${version}.ino.bin`);
        
        // Check if binary file exists
        try {
          compiledBinary = await fs.promises.readFile(binaryPath);
          logger.info(`Successfully read binary file at ${binaryPath}`);
        } catch (error: unknown) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          logger.error(`Failed to read binary file at ${binaryPath}: ${errorMessage}`);
          throw new Error(`Failed to compile firmware: binary not found after compilation`);
        }
      } catch (error: any) {
        logger.error(`Compilation failed: ${error.message}`);
        throw new Error(`Failed to compile firmware: ${error.message}`);
      }
      
      // We don't clean up the build directory to allow for debugging
    }

    // Insert into database
    const result = await executeQuery<any>(
      `INSERT INTO station_firmware_binaries (version, name, data, compiled_binary) 
       VALUES (?, ?, ?, ?)`,
      [version, name, isCompiled ? null : fileData, compiledBinary]
    );

    if (!result || !result.insertId) {
      throw new Error('Failed to insert firmware');
    }

    return {
      id: result.insertId,
      version,
      name,
      data: isCompiled ? null : fileData,
      compiled_binary: compiledBinary,
      uploaded_at: new Date()
    };
  } catch (error: any) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new Error('A firmware with this version already exists');
    }
    throw error;
  }
}

export async function getFirmwareList(): Promise<FirmwareBinary[]> {
  const results = await executeQuery<FirmwareBinary[]>(
    'SELECT id, version, name, uploaded_at, (data IS NOT NULL) as has_source, (compiled_binary IS NOT NULL) as has_compiled FROM station_firmware_binaries ORDER BY uploaded_at DESC'
  );
  return results;
}

export async function searchStations(query: string): Promise<WeatherStation[]> {
  try {
    const results = await executeQuery<WeatherStation[]>(
      `SELECT id, name, 
        (SELECT version FROM station_firmware_binaries 
         WHERE id = (SELECT firmware_id FROM station_firmware_commands 
                    WHERE station_id = weather_stations.id)) as current_firmware_version
       FROM weather_stations 
       WHERE id LIKE ? OR name LIKE ?
       ORDER BY name`,
      [`%${query}%`, `%${query}%`]
    );
    return results;
  } catch (error: any) {
    logger.error(`Error searching stations: ${error.message}`);
    return [];
  }
}

export async function updateStationFirmware(
  stationIds: string[], 
  firmwareId: number
): Promise<{ success: boolean; error?: string }> {
  try {
    // Start a transaction
    await executeQuery('START TRANSACTION');

    // Update each station's firmware command
    for (const stationId of stationIds) {
      await executeQuery(
        `INSERT INTO station_firmware_commands 
         (station_id, upgrade_needed, firmware_id) 
         VALUES (?, 1, ?)
         ON DUPLICATE KEY UPDATE 
         upgrade_needed = 1,
         firmware_id = ?,
         last_updated = CURRENT_TIMESTAMP`,
        [stationId, firmwareId, firmwareId]
      );
    }

    await executeQuery('COMMIT');
    return { success: true };
  } catch (error: any) {
    await executeQuery('ROLLBACK');
    logger.error(`Error updating station firmware: ${error.message}`);
    return { success: false, error: 'Failed to update station firmware' };
  }
}

interface FirmwareData {
  data: Buffer;
}

export async function getFirmwareContent(firmwareId: number): Promise<string | null> {
  try {
    const results = await executeQuery<FirmwareData[]>(
      'SELECT data FROM station_firmware_binaries WHERE id = ?',
      [firmwareId]
    );

    if (!results || results.length === 0) {
      return null;
    }

    // Convert Buffer to string if it's text-based content
    const content = results[0].data.toString('utf-8');
    return content;
  } catch (error: any) {
    logger.error(`Error getting firmware content: ${error.message}`);
    return null;
  }
}

export async function updateFirmwareContent(firmwareId: number, content: string): Promise<FirmwareBinary> {
  // Get firmware info from database
  const firmware = await executeQuery<FirmwareBinary[]>(
    'SELECT id, version, name FROM station_firmware_binaries WHERE id = ?',
    [firmwareId]
  );

  if (!firmware || firmware.length === 0) {
    throw new Error('Firmware not found');
  }

  const version = firmware[0].version;
  
  // Create build directory structure in the expected location
  const buildDir = `/var/www/firmware/builds/${version}`;
  await fs.promises.mkdir(buildDir, { recursive: true });

  try {
    // Save the content to a sketch file with the same name as the directory
    const sketchFile = path.join(buildDir, `${version}.ino`);
    await fs.promises.writeFile(sketchFile, content);

    logger.info(`Compiling firmware at ${sketchFile}`);
    
    // Compile the firmware with a timeout of 60 seconds
    const compilePromise = execPromise(
      `arduino-cli compile --fqbn esp32:esp32:esp32 --output-dir "${buildDir}"  "${sketchFile}"`
    );
    
    // Set a timeout for the compilation process
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Compilation timed out after 120 seconds')), 120000);
    });
    
    // Race the compilation against the timeout
    const { stdout, stderr } = await Promise.race([compilePromise, timeoutPromise]) as any;
    
    logger.info(`Compilation completed. stdout: ${stdout}`);
    if (stderr) {
      logger.warn(`Compilation stderr: ${stderr}`);
    }

    // Update the source code in the database regardless of compilation result
    // This ensures the edited code is saved even if compilation fails
    await executeQuery<any>(
      `UPDATE station_firmware_binaries SET data = ? WHERE id = ?`,
      [content, firmwareId]
    );
    
    // Get the compiled binary path
    const binaryPath = path.join(buildDir,`${version}.ino.bin`);
    
    // Check if binary file exists
    let binaryContent: Buffer | null = null;
    try {
      binaryContent = await fs.promises.readFile(binaryPath);
      logger.info(`Successfully read binary file at ${binaryPath}`);
      
      // Update the binary in the database
      await executeQuery<any>(
        `UPDATE station_firmware_binaries SET compiled_binary = ? WHERE id = ?`,
        [binaryContent, firmwareId]
      );
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error(`Failed to read binary file at ${binaryPath}: ${errorMessage}`);
      // We don't throw here because we still want to return the updated source code
      // The binary will remain unchanged in the database
    }

    return {
      id: firmwareId,
      version: firmware[0].version,
      name: firmware[0].name,
      data: Buffer.from(content),
      compiled_binary: binaryContent,
      uploaded_at: new Date()
    };
  } catch (error: any) {
    logger.error(`Error updating firmware content: ${error.message}`);
    
    // Still try to save the source code to database even if compilation failed
    try {
      await executeQuery<any>(
        `UPDATE station_firmware_binaries SET data = ? WHERE id = ?`,
        [content, firmwareId]
      );
      logger.info(`Source code saved despite compilation error`);
    } catch (dbError: any) {
      logger.error(`Failed to save source code: ${dbError.message}`);
    }
    
    throw error;
  }
  // We don't clean up the build directory to allow for debugging
}

export async function deleteFirmware(firmwareId: number): Promise<boolean> {
  try {
    // Fetch firmware data to get version (for deleting files on filesystem if needed)
    const firmware = await executeQuery<FirmwareBinary[]>(
      'SELECT version FROM station_firmware_binaries WHERE id = ?',
      [firmwareId]
    );

    if (!firmware || firmware.length === 0) {
      logger.error(`Firmware with ID ${firmwareId} not found for deletion`);
      return false;
    }

    const version = firmware[0].version;

    // Start a transaction
    await executeQuery('START TRANSACTION');

    // Delete any firmware commands referencing this firmware
    await executeQuery(
      'UPDATE station_firmware_commands SET firmware_id = NULL WHERE firmware_id = ?',
      [firmwareId]
    );

    // Delete the firmware record
    await executeQuery(
      'DELETE FROM station_firmware_binaries WHERE id = ?',
      [firmwareId]
    );

    // Commit transaction
    await executeQuery('COMMIT');

    // Delete associated build files if they exist
    try {
      const buildDir = `/var/www/firmware/builds/${version}`;
      if (fs.existsSync(buildDir)) {
        // Delete directory recursively
        await fs.promises.rm(buildDir, { recursive: true, force: true });
        logger.info(`Deleted firmware build directory at ${buildDir}`);
      }
    } catch (fileError) {
      // Log but don't fail the operation if file deletion fails
      logger.error(`Error deleting firmware build files: ${fileError}`);
    }

    logger.info(`Successfully deleted firmware with ID ${firmwareId}`);
    return true;
  } catch (error: any) {
    // Rollback transaction on error
    await executeQuery('ROLLBACK');
    logger.error(`Error deleting firmware: ${error.message}`);
    return false;
  }
} 