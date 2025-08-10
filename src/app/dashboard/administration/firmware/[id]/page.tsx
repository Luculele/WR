'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useSubscriptionStore } from '@/store/subscriptionStore'
import { use } from 'react'
import Editor from '@monaco-editor/react'
import { FiSave } from 'react-icons/fi'

export default function FirmwareEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const { user } = useSubscriptionStore()
  const [content, setContent] = useState<string>('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const editorRef = useRef<any>(null)
  const resolvedParams = use(params)

  useEffect(() => {
    // Check if user has admin privileges
    if (user && !user.is_admin) {
      router.push('/dashboard')
      return
    }

    const fetchFirmwareContent = async () => {
      try {
        const token = localStorage.getItem('weatherev_token')
        const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
        
        if (!token || !userData.deviceId) {
          throw new Error('Missing authentication credentials')
        }

        const response = await fetch(`/api/firmware/${resolvedParams.id}/content`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'x-device-id': userData.deviceId
          }
        })

        if (response.status === 401) {
          throw new Error('Unauthorized access')
        }

        if (response.status === 403) {
          throw new Error('Admin access required')
        }

        if (!response.ok) {
          throw new Error('Failed to fetch firmware content')
        }

        const data = await response.text()
        setContent(data)
      } catch (error) {
        console.error('Error fetching firmware:', error)
        setError(error instanceof Error ? error.message : 'An error occurred')
        
        // If authentication fails, redirect to login
        if (error instanceof Error && 
            (error.message.includes('Missing authentication') || 
             error.message.includes('Unauthorized'))) {
          router.push('/login')
        }
      } finally {
        setIsLoading(false)
      }
    }

    if (user) {
      fetchFirmwareContent()
    }
  }, [user, router, resolvedParams.id])

  const handleSave = async () => {
    if (!editorRef.current) return

    try {
      setIsSaving(true)
      const token = localStorage.getItem('weatherev_token')
      const userData = JSON.parse(localStorage.getItem('weatherev_user') || '{}')
      
      if (!token || !userData.deviceId) {
        throw new Error('Missing authentication credentials')
      }

      // Get the current content from the editor
      const currentContent = editorRef.current.getValue()

      const response = await fetch(`/api/firmware/${resolvedParams.id}/content`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-device-id': userData.deviceId,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ content: currentContent })
      })

      if (response.status === 401) {
        throw new Error('Unauthorized access')
      }

      if (response.status === 403) {
        throw new Error('Admin access required')
      }

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save firmware content')
      }

      const data = await response.json()
      setMessage({ type: 'success', text: data.message })
      
      // Redirect after a short delay to show the success message
      setTimeout(() => {
        router.push('/dashboard/administration')
      }, 1500)
    } catch (error) {
      console.error('Error saving firmware:', error)
      setError(error instanceof Error ? error.message : 'An error occurred')
      
      // If authentication fails, redirect to login
      if (error instanceof Error && 
          (error.message.includes('Missing authentication') || 
           error.message.includes('Unauthorized'))) {
        router.push('/login')
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleEditorDidMount = (editor: any) => {
    editorRef.current = editor
  }

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="animate-pulse flex space-x-4">
          <div className="flex-1 space-y-6 py-1">
            <div className="h-6 bg-gray-200  rounded w-3/4"></div>
            <div className="space-y-3">
              <div className="h-4 bg-gray-200  rounded"></div>
              <div className="h-4 bg-gray-200  rounded"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-8">
      <div className="mb-6 flex justify-between items-center">
        <h1 className="text-2xl font-bold">Edit Firmware</h1>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="btn btn-primary flex items-center gap-2"
        >
          <FiSave className="w-4 h-4" />
          {isSaving ? 'Saving...' : 'Save Changes and Compile'}
        </button>
      </div>

      {/* Alert Messages */}
      {message && (
        <div className={`mb-6 p-4 rounded-md ${
          message.type === 'success' 
            ? 'bg-green-50 text-green-800 border border-green-200' 
            : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {message.text}
        </div>
      )}

      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-800 rounded-md p-4">
          {error}
        </div>
      )}

      <div className="border border-gray-200  rounded-md overflow-hidden">
        <Editor
          height="calc(100vh - 200px)"
          defaultLanguage="cpp"
          defaultValue={content}
          theme="vs-dark"
          options={{
            minimap: { enabled: true },
            fontSize: 14,
            lineNumbers: 'on',
            roundedSelection: false,
            scrollBeyondLastLine: false,
            readOnly: false,
            automaticLayout: true,
            tabSize: 2,
            wordWrap: 'on',
            folding: true,
            lineDecorationsWidth: 0,
            lineNumbersMinChars: 3,
            renderLineHighlight: 'all',
            scrollbar: {
              vertical: 'visible',
              horizontal: 'visible',
              verticalScrollbarSize: 10,
              horizontalScrollbarSize: 10,
              verticalSliderSize: 10,
              horizontalSliderSize: 10,
              arrowSize: 30,
            },
          }}
          onMount={handleEditorDidMount}
          onChange={(value) => setContent(value || '')}
        />
      </div>
    </div>
  )
} 