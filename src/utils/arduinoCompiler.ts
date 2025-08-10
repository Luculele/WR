import { exec } from 'child_process';
import { promisify } from 'util';
import { logger } from './logger';
import fs from 'fs';
import path from 'path';

const execAsync = promisify(exec);

const BUILD_DIR = '/var/www/firmware/builds';
const ARDUINO_BOARD = 'esp32:esp32:esp32'; // Adjust this based on your board type

export async function compileArduinoSketch(sketchPath: string, version: string): Promise<string> {
  try {
    // Ensure build directory exists
    if (!fs.existsSync(BUILD_DIR)) {
      fs.mkdirSync(BUILD_DIR, { recursive: true });
    }

    // Create a unique build directory for this version
    const buildDir = path.join(BUILD_DIR, `v${version}`);
    if (!fs.existsSync(buildDir)) {
      fs.mkdirSync(buildDir, { recursive: true });
    }

    // Copy the sketch to the build directory
    const sketchName = path.basename(sketchPath, '.ino');
    const buildSketchPath = path.join(buildDir, `${sketchName}.ino`);
    fs.copyFileSync(sketchPath, buildSketchPath);

    // Compile the sketch
    const compileCommand = `arduino-cli compile --fqbn ${ARDUINO_BOARD} --build-property compiler.cpp.extra_flags="-Os" --build-property compiler.c.extra_flags="-Os" ${buildSketchPath}`;
    await execAsync(compileCommand);

    // The compiled binary will be in the build directory
    const binaryPath = path.join(buildDir, `${sketchName}.${ARDUINO_BOARD}.hex`);
    
    // Read the binary file
    const binaryData = fs.readFileSync(binaryPath);

    // Clean up build files
    fs.rmSync(buildDir, { recursive: true, force: true });

    return binaryData.toString('base64');
  } catch (error: any) {
    logger.error(`Error compiling Arduino sketch: ${error.message}`);
    throw new Error(`Failed to compile Arduino sketch: ${error.message}`);
  }
} 