'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Textbox, Rect, FabricImage } from 'fabric';
import SignaturePad from '../components/SignaturePad';

export const dynamicParams = false;

const PdfViewer = dynamic(() => import('../components/PdfViewer'), {
  ssr: false,
});

const FormOverlay = dynamic(() => import('../components/FormOverlay'), {
  ssr: false,
});

const PDF_URL = 'https://api.attunehearttherapy.com/media/documents/2025/12/19/Child_Biopsychosocial.pdf';

export default function PdfFormPage() {
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [canvas, setCanvas] = useState<any>(null);
  const [pdfUrl, setPdfUrl] = useState<string>(PDF_URL);
  const [showPdfSelector, setShowPdfSelector] = useState(true);
  const [inputUrl, setInputUrl] = useState<string>('');

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>('');
  const [previewPdf, setPreviewPdf] = useState<Uint8Array | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [numPages, setNumPages] = useState<number>(0);
  const [pdfWidth] = useState(595); // A4 width in points (210mm)
  const [addMode, setAddMode] = useState<'text' | 'checkmark' | 'insertSignature' | null>(null);
  const [selectedObject, setSelectedObject] = useState<any>(null);
  const [fontSize, setFontSize] = useState(14);
  const [fontColor, setFontColor] = useState('#000000');
  const [copiedObject, setCopiedObject] = useState<any>(null);
  const [signature, setSignature] = useState<string>('');

  const loadPdfFromUrl = useCallback(async (url: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to fetch PDF');
      }
      const bytes = await response.arrayBuffer();
      setPdfBytes(bytes);
      setPdfUrl(url);
      setShowPdfSelector(false);
      setLoading(false);
    } catch (err) {
      console.error('Error loading PDF:', err);
      setError('Failed to load PDF from URL. Please check the URL and try again.');
      setLoading(false);
    }
  }, []);

  const handleUrlSubmit = useCallback(() => {
    if (!inputUrl.trim()) {
      alert('Please enter a PDF URL');
      return;
    }
    loadPdfFromUrl(inputUrl);
  }, [inputUrl, loadPdfFromUrl]);

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      alert('Please upload a PDF file');
      return;
    }

    setLoading(true);
    setError('');
    const reader = new FileReader();
    
    reader.onload = (e) => {
      const arrayBuffer = e.target?.result as ArrayBuffer;
      if (arrayBuffer) {
        setPdfBytes(arrayBuffer);
        setPdfUrl(file.name);
        setShowPdfSelector(false);
        setLoading(false);
      }
    };
    
    reader.onerror = () => {
      setError('Failed to read PDF file');
      setLoading(false);
    };
    
    reader.readAsArrayBuffer(file);
  }, []);

  const handleLoadDefaultPdf = useCallback(() => {
    loadPdfFromUrl(PDF_URL);
  }, [loadPdfFromUrl]);

  const handleChangePdf = useCallback(() => {
    setShowPdfSelector(true);
    setPdfBytes(null);
    setNumPages(0);
    setPreviewPdf(null);
    setShowPreview(false);
    // Clear canvas
    if (canvas) {
      canvas.clear();
    }
  }, [canvas]);

  const handleCanvasReady = useCallback((fabricCanvas: any) => {
    // Configure canvas for proper interaction
    fabricCanvas.selection = true;
    fabricCanvas.defaultCursor = 'default';
    fabricCanvas.hoverCursor = 'move';
    fabricCanvas.renderOnAddRemove = true;
    
    setCanvas(fabricCanvas);
    
    // Listen for selection changes
    fabricCanvas.on('selection:created', (e: any) => {
      setSelectedObject(e.selected[0]);
      if (e.selected[0] && e.selected[0].type === 'textbox') {
        setFontSize(e.selected[0].fontSize || 14);
        setFontColor(e.selected[0].fill || '#000000');
      }
    });
    
    fabricCanvas.on('selection:updated', (e: any) => {
      setSelectedObject(e.selected[0]);
      if (e.selected[0] && e.selected[0].type === 'textbox') {
        setFontSize(e.selected[0].fontSize || 14);
        setFontColor(e.selected[0].fill || '#000000');
      }
    });
    
    fabricCanvas.on('selection:cleared', () => {
      setSelectedObject(null);
    });
    
    // Debug: log when objects are added
    fabricCanvas.on('object:added', (e: any) => {
      console.log('Object added:', e.target.type, 'at', e.target.left, e.target.top);
    });
  }, []);

  const handleSignatureSave = useCallback((dataUrl: string) => {
    setSignature(dataUrl);
    console.log('Signature saved');
  }, []);

  const handleSignatureClear = useCallback(() => {
    setSignature('');
    console.log('Signature cleared');
  }, []);



  const enableAddTextMode = useCallback(() => {
    setAddMode('text');
  }, []);

  const enableAddCheckmarkMode = useCallback(() => {
    setAddMode('checkmark');
  }, []);

  const enableInsertSignatureMode = useCallback(() => {
    if (!signature) {
      alert('Please save a signature first using the signature pad below');
      return;
    }
    setAddMode('insertSignature');
  }, [signature]);

  const deleteSelected = useCallback(() => {
    if (!canvas) return;
    const activeObjects = canvas.getActiveObjects();
    if (activeObjects.length) {
      activeObjects.forEach((obj: any) => canvas.remove(obj));
      canvas.discardActiveObject();
      canvas.renderAll();
    }
  }, [canvas]);

  const copySelected = useCallback(() => {
    if (!canvas || !selectedObject) return;
    setCopiedObject(selectedObject);
  }, [canvas, selectedObject]);

  const pasteObject = useCallback(async () => {
    if (!canvas || !copiedObject) return;
    
    try {
      const cloned = await copiedObject.clone();
      cloned.set({
        left: (copiedObject.left || 0) + 20,
        top: (copiedObject.top || 0) + 20,
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
      });
      canvas.add(cloned);
      canvas.setActiveObject(cloned);
      canvas.renderAll();
    } catch (err) {
      console.error('Error pasting object:', err);
    }
  }, [canvas, copiedObject]);

  const changeFontSize = useCallback((size: number) => {
    if (!canvas || !selectedObject || selectedObject.type !== 'textbox') return;
    selectedObject.set('fontSize', size);
    setFontSize(size);
    canvas.renderAll();
  }, [canvas, selectedObject]);

  const changeFontColor = useCallback((color: string) => {
    if (!canvas || !selectedObject || selectedObject.type !== 'textbox') return;
    selectedObject.set('fill', color);
    setFontColor(color);
    canvas.renderAll();
  }, [canvas, selectedObject]);

  const increaseSize = useCallback(() => {
    if (!canvas || !selectedObject) return;
    const scaleX = selectedObject.scaleX || 1;
    const scaleY = selectedObject.scaleY || 1;
    selectedObject.set({
      scaleX: scaleX * 1.1,
      scaleY: scaleY * 1.1,
    });
    canvas.renderAll();
  }, [canvas, selectedObject]);

  const decreaseSize = useCallback(() => {
    if (!canvas || !selectedObject) return;
    const scaleX = selectedObject.scaleX || 1;
    const scaleY = selectedObject.scaleY || 1;
    selectedObject.set({
      scaleX: scaleX * 0.9,
      scaleY: scaleY * 0.9,
    });
    canvas.renderAll();
  }, [canvas, selectedObject]);

  const handleCanvasClick = useCallback(async (e: any) => {
    if (!canvas || !addMode) return;

    const pointer = canvas.getPointer(e.e);
    
    if (addMode === 'text') {
      const textbox = new Textbox('Type here...', {
        left: pointer.x,
        top: pointer.y,
        width: 200,
        fontSize: 14,
        fill: '#000000',
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderColor: '#2563eb',
        cornerColor: '#2563eb',
        cornerSize: 8,
        transparentCorners: false,
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockMovementX: false,
        lockMovementY: false,
      });
      
      canvas.add(textbox);
      canvas.setActiveObject(textbox);
      canvas.renderAll();
      
      // Exit add mode and enable interaction
      setAddMode(null);
    } else if (addMode === 'checkmark') {
      // Create just a checkmark symbol (smaller size for checkboxes)
      const checkmark = new Textbox('✓', {
        left: pointer.x,
        top: pointer.y,
        width: 20,
        fontSize: 14,
        fill: '#000000',
        backgroundColor: 'transparent',
        borderColor: '#16a34a',
        cornerColor: '#16a34a',
        cornerSize: 6,
        transparentCorners: false,
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockMovementX: false,
        lockMovementY: false,
        textAlign: 'center',
      });
      
      // Mark it as a checkmark for export
      (checkmark as any).isCheckmark = true;
      
      canvas.add(checkmark);
      canvas.setActiveObject(checkmark);
      canvas.renderAll();
      
      // Exit add mode and enable interaction
      setAddMode(null);
    } else if (addMode === 'insertSignature' && signature) {
      // Insert the saved signature as an image
      try {
        const img = await FabricImage.fromURL(signature);
        img.set({
          left: pointer.x,
          top: pointer.y,
          scaleX: 0.5, // Scale down to reasonable size
          scaleY: 0.5,
          cornerColor: '#8b5cf6',
          cornerSize: 8,
          transparentCorners: false,
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
        });
        
        // Mark it as a signature image for export
        (img as any).isSignatureImage = true;
        
        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.renderAll();
        
        console.log('Signature image inserted at', pointer.x, pointer.y);
      } catch (err) {
        console.error('Error inserting signature:', err);
        alert('Error inserting signature. Please try again.');
      }
      
      // Exit add mode and enable interaction
      setAddMode(null);
    }
  }, [canvas, addMode, signature]);

  useEffect(() => {
    if (!canvas) return;

    const handleClick = (e: any) => {
      if (!addMode) return;
      handleCanvasClick(e);
    };

    if (addMode) {
      // Change cursor for add mode
      const cursor = addMode === 'text' ? 'text' : addMode === 'insertSignature' ? 'pointer' : 'crosshair';
      canvas.defaultCursor = cursor;
      canvas.hoverCursor = cursor;
      // Temporarily disable selection while in add mode
      canvas.selection = false;
      canvas.forEachObject((obj: any) => {
        obj.selectable = false;
        obj.evented = false;
      });
      canvas.on('mouse:down', handleClick);
    } else {
      // Reset cursor and enable full interaction
      canvas.defaultCursor = 'default';
      canvas.hoverCursor = 'move';
      canvas.selection = true;
      canvas.isDrawingMode = false;
      
      // Make all objects selectable and movable
      canvas.forEachObject((obj: any) => {
        obj.selectable = true;
        obj.evented = true;
        obj.hasControls = true;
        obj.hasBorders = true;
        obj.lockMovementX = false;
        obj.lockMovementY = false;
      });
      
      canvas.off('mouse:down', handleClick);
      canvas.renderAll();
    }

    return () => {
      canvas.off('mouse:down', handleClick);
    };
  }, [canvas, addMode, handleCanvasClick]);

  const handlePreview = async () => {
    if (!canvas) {
      alert('Please add some fields to the form');
      return;
    }

    try {
      let freshPdfBytes: ArrayBuffer;
      
      // Fetch the PDF again to get a fresh ArrayBuffer
      if (pdfUrl.startsWith('http://') || pdfUrl.startsWith('https://')) {
        const response = await fetch(pdfUrl);
        freshPdfBytes = await response.arrayBuffer();
      } else {
        // For uploaded files, use the current pdfBytes
        if (!pdfBytes) {
          alert('PDF data not available. Please reload the PDF.');
          return;
        }
        // Create a copy to avoid detached buffer issues
        freshPdfBytes = pdfBytes.slice(0);
      }
      
      console.log('=== PREVIEW GENERATION START ===');
      console.log('Fetched PDF size:', freshPdfBytes.byteLength);
      console.log('Canvas objects:', canvas.getObjects().length);
      console.log('Canvas objects details:', canvas.getObjects().map((o: any) => ({
        type: o.type,
        text: o.text,
        left: o.left,
        top: o.top
      })));
      
      const { exportPdf } = await import('../utils/pdfExport');
      const filledPdf = await exportPdf(freshPdfBytes, canvas, signature);
      
      console.log('Filled PDF type:', typeof filledPdf);
      console.log('Filled PDF is Uint8Array:', filledPdf instanceof Uint8Array);
      console.log('Filled PDF length:', filledPdf?.length);
      console.log('Filled PDF first bytes:', filledPdf?.slice(0, 10));
      console.log('=== PREVIEW GENERATION END ===');
      
      if (!filledPdf || filledPdf.length === 0) {
        alert('Error: Generated PDF is empty');
        return;
      }
      
      // Convert to regular array to avoid detached buffer issues
      const pdfArray = Array.from(filledPdf);
      const newPdf = new Uint8Array(pdfArray);
      
      console.log('Created new PDF array, length:', newPdf.length);
      console.log('First 10 bytes of new PDF:', Array.from(newPdf.slice(0, 10)));
      
      setPreviewPdf(newPdf);
      setShowPreview(true);
      
      console.log('Preview state updated');
    } catch (err) {
      console.error('Error generating preview:', err);
      alert('Error generating preview: ' + (err as Error).message);
    }
  };

  const handleDownload = () => {
    console.log('=== DOWNLOAD START ===');
    console.log('PreviewPdf exists:', !!previewPdf);
    
    if (!previewPdf) {
      alert('Please preview the PDF first');
      return;
    }
    
    try {
      console.log('PreviewPdf type:', typeof previewPdf);
      console.log('PreviewPdf constructor:', previewPdf.constructor.name);
      console.log('PreviewPdf length:', previewPdf.length);
      console.log('PreviewPdf is Uint8Array:', previewPdf instanceof Uint8Array);
      console.log('PreviewPdf first 10 bytes:', Array.from(previewPdf.slice(0, 10)));
      
      // Check if the buffer is detached
      try {
        const testSlice = previewPdf.slice(0, 1);
        console.log('Buffer is accessible');
      } catch (e) {
        console.error('Buffer is detached!', e);
        alert('Error: PDF data is no longer accessible. Please preview again.');
        return;
      }
      
      // Create blob from Uint8Array
      const blob = new Blob([previewPdf as any], { type: 'application/pdf' });
      console.log('Download blob size:', blob.size, 'bytes');
      
      if (blob.size === 0) {
        console.error('Blob is empty! PreviewPdf length was:', previewPdf.length);
        alert('Error: PDF is empty. Please try previewing again.');
        return;
      }
      
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `filled-form-${Date.now()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      console.log('=== DOWNLOAD SUCCESS ===');
      alert('PDF downloaded successfully!');
    } catch (err) {
      console.error('Error downloading PDF:', err);
      alert('Error downloading PDF: ' + (err as Error).message);
    }
  };

  const handleSubmit = async () => {
    if (!previewPdf) {
      alert('Please preview the PDF first');
      return;
    }

    setSubmitting(true);
    try {
      console.log('Submitting PDF, size:', previewPdf.length);
      const pdfBlob = new Blob([previewPdf as any], { type: 'application/pdf' });
      
      const submitResponse = await fetch('/api/submit', {
        method: 'POST',
        body: pdfBlob,
        headers: { 'Content-Type': 'application/pdf' },
      });

      const result = await submitResponse.json();
      
      if (result.success) {
        alert('PDF submitted successfully!');
        // Reset preview
        setShowPreview(false);
        setPreviewPdf(null);
      } else {
        alert('Failed to submit PDF');
      }
    } catch (err) {
      console.error('Error submitting PDF:', err);
      alert('Error submitting PDF');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-lg">Loading PDF...</p>
        </div>
      </div>
    );
  }

  // Show PDF selector if no PDF is loaded
  if (showPdfSelector) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-8">
        <div className="max-w-2xl w-full bg-white rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold mb-6 text-center">PDF Form Filler</h1>
          
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{error}</p>
            </div>
          )}
          
          <div className="space-y-6">
            {/* Load from URL */}
            <div className="border rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <span>🔗</span> Load PDF from URL
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputUrl}
                  onChange={(e) => setInputUrl(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleUrlSubmit()}
                  placeholder="Enter PDF URL (e.g., https://example.com/document.pdf)"
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  onClick={handleUrlSubmit}
                  className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 whitespace-nowrap"
                >
                  Load URL
                </button>
              </div>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-4">
              <div className="flex-1 border-t border-gray-300"></div>
              <span className="text-gray-500 font-medium">OR</span>
              <div className="flex-1 border-t border-gray-300"></div>
            </div>

            {/* Upload from Computer */}
            <div className="border rounded-lg p-6">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <span>📁</span> Upload PDF from Computer
              </h2>
              <label className="block">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="pdf-upload"
                />
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 hover:bg-blue-50 cursor-pointer transition-colors">
                  <div className="text-4xl mb-2">📄</div>
                  <p className="text-gray-700 font-medium mb-1">Click to upload PDF</p>
                  <p className="text-sm text-gray-500">or drag and drop</p>
                </div>
              </label>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-4">
              <div className="flex-1 border-t border-gray-300"></div>
              <span className="text-gray-500 font-medium">OR</span>
              <div className="flex-1 border-t border-gray-300"></div>
            </div>

            {/* Load Default PDF */}
            <div className="border rounded-lg p-6 bg-gray-50">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <span>📋</span> Use Sample PDF
              </h2>
              <p className="text-sm text-gray-600 mb-4">
                Load a sample PDF to try out the form filler
              </p>
              <button
                onClick={handleLoadDefaultPdf}
                className="w-full px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 font-medium"
              >
                Load Sample PDF
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sticky Toolbar */}
      <div className="sticky top-0 z-50 bg-white shadow-md border-b">
        <div className="container mx-auto px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold">PDF Form Filler</h1>
              {pdfUrl && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">
                    📄 {pdfUrl.length > 40 ? pdfUrl.substring(0, 40) + '...' : pdfUrl}
                  </span>
                  <button
                    onClick={handleChangePdf}
                    className="px-3 py-1 text-xs bg-gray-500 text-white rounded hover:bg-gray-600"
                    title="Change PDF"
                  >
                    Change PDF
                  </button>
                </div>
              )}
            </div>
            {!showPreview && (
              <div className="flex gap-2 items-center flex-wrap">
                <button
                  onClick={enableAddTextMode}
                  className={`px-4 py-2 text-white text-sm rounded shadow flex items-center gap-2 ${
                    addMode === 'text' 
                      ? 'bg-blue-700 ring-2 ring-blue-300' 
                      : 'bg-blue-500 hover:bg-blue-600'
                  }`}
                  title="Click to add text field"
                >
                  <span>📝</span> {addMode === 'text' ? 'Click on PDF...' : 'Add Text'}
                </button>
                <button
                  onClick={enableAddCheckmarkMode}
                  className={`px-4 py-2 text-white text-sm rounded shadow flex items-center gap-2 ${
                    addMode === 'checkmark' 
                      ? 'bg-green-700 ring-2 ring-green-300' 
                      : 'bg-green-500 hover:bg-green-600'
                  }`}
                  title="Click to add checkmark"
                >
                  <span>✓</span> {addMode === 'checkmark' ? 'Click on PDF...' : 'Add Checkmark'}
                </button>
                
                {signature && (
                  <button
                    onClick={enableInsertSignatureMode}
                    className={`px-4 py-2 text-white text-sm rounded shadow flex items-center gap-2 ${
                      addMode === 'insertSignature' 
                        ? 'bg-purple-700 ring-2 ring-purple-300' 
                        : 'bg-purple-500 hover:bg-purple-600'
                    }`}
                    title="Click to insert your saved signature"
                  >
                    <span>🖊️</span> {addMode === 'insertSignature' ? 'Click on PDF...' : 'Insert Signature'}
                  </button>
                )}
                
                {selectedObject && (
                  <>
                    <div className="h-6 w-px bg-gray-300 mx-2"></div>
                    
                    {selectedObject.type === 'textbox' && (
                      <>
                        <input
                          type="number"
                          value={fontSize}
                          onChange={(e) => changeFontSize(Number(e.target.value))}
                          className="w-16 px-2 py-1 border rounded text-sm"
                          min="8"
                          max="72"
                          title="Font Size"
                        />
                        <input
                          type="color"
                          value={fontColor}
                          onChange={(e) => changeFontColor(e.target.value)}
                          className="w-10 h-8 border rounded cursor-pointer"
                          title="Font Color"
                        />
                      </>
                    )}
                    
                    <button
                      onClick={increaseSize}
                      className="px-3 py-2 bg-purple-500 text-white text-sm rounded shadow hover:bg-purple-600"
                      title="Increase Size"
                    >
                      🔼
                    </button>
                    <button
                      onClick={decreaseSize}
                      className="px-3 py-2 bg-purple-500 text-white text-sm rounded shadow hover:bg-purple-600"
                      title="Decrease Size"
                    >
                      🔽
                    </button>
                    <button
                      onClick={copySelected}
                      className="px-3 py-2 bg-green-500 text-white text-sm rounded shadow hover:bg-green-600"
                      title="Copy"
                    >
                      📋
                    </button>
                    {copiedObject && (
                      <button
                        onClick={pasteObject}
                        className="px-3 py-2 bg-green-600 text-white text-sm rounded shadow hover:bg-green-700"
                        title="Paste"
                      >
                        📄
                      </button>
                    )}
                    <button
                      onClick={deleteSelected}
                      className="px-3 py-2 bg-red-500 text-white text-sm rounded shadow hover:bg-red-600"
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </>
                )}
                
                {addMode && (
                  <button
                    onClick={() => setAddMode(null)}
                    className="px-4 py-2 bg-orange-500 text-white text-sm rounded shadow hover:bg-orange-600 flex items-center gap-2"
                    title="Cancel"
                  >
                    <span>✖️</span> Cancel
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container mx-auto p-8">
        {!showPreview ? (
          <>
            <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Instructions:</strong> {addMode 
                  ? `Click anywhere on the PDF to place your ${
                      addMode === 'text' ? 'text field' : 
                      addMode === 'checkmark' ? 'checkmark' :
                      addMode === 'insertSignature' ? 'saved signature' : 'item'
                    }. Click Cancel to exit.`
                  : `Click toolbar buttons to add fields. Save a signature below to enable "Insert Signature" button. Double-click text to edit.`
                } {numPages > 0 && `(${numPages} page${numPages > 1 ? 's' : ''})`}
              </p>
            </div>

            {/* PDF with Overlay */}
            <div className="border rounded-lg p-8 mb-8 bg-white">
              <h2 className="text-xl font-semibold mb-6">Fill Your Form</h2>
              <div className="flex justify-center">
                {pdfBytes && (
                  <div 
                    style={{ 
                      position: 'relative',
                      cursor: addMode === 'text' ? 'text' : 
                              addMode === 'checkmark' ? 'pointer' : 
                              addMode === 'insertSignature' ? 'pointer' : 
                              'default',
                      width: pdfWidth,
                      height: numPages * 842,
                    }}
                    className="shadow-lg"
                  >
                    {/* PDF Layer - Bottom */}
                    <div style={{ 
                      position: 'absolute', 
                      top: 0, 
                      left: 0, 
                      zIndex: 1,
                      pointerEvents: 'none'
                    }}>
                      <PdfViewer 
                        pdfBytes={pdfBytes} 
                        onLoadSuccess={setNumPages}
                        width={pdfWidth}
                      />
                    </div>
                    
                    {/* Canvas Overlay - Top */}
                    <div style={{ 
                      position: 'absolute', 
                      top: 0, 
                      left: 0, 
                      zIndex: 10,
                      width: '100%',
                      height: '100%'
                    }}>
                      <FormOverlay 
                        onReady={handleCanvasReady}
                        width={pdfWidth}
                        height={numPages * 842}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Signature Pad Section */}
            <div className="border rounded-lg p-4 mb-8 bg-white">
              <h2 className="text-xl font-semibold mb-4">Signature Pad (Optional)</h2>
              <p className="text-sm text-gray-600 mb-4">
                Draw your signature here. You can use it with signature boxes or just for reference.
              </p>
              <SignaturePad onSave={handleSignatureSave} onClear={handleSignatureClear} />
              {signature && (
                <div className="mt-4">
                  <p className="text-sm text-green-600">✓ Signature saved</p>
                  <img src={signature} alt="Signature" className="mt-2 border border-gray-300 rounded" style={{ maxWidth: '300px' }} />
                </div>
              )}
            </div>

            {/* Preview Button */}
            <div className="flex gap-4">
              <button
                onClick={handlePreview}
                disabled={!canvas}
                className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <span>👁️</span> Preview & Download PDF
              </button>
              <p className="text-sm text-gray-600 flex items-center">
                Add fields to the PDF, then preview to see the final result
              </p>
            </div>
          </>
        ) : (
          <>
            {/* Preview Section */}
            <div className="border rounded-lg p-8 mb-8 bg-white">
              <h2 className="text-xl font-semibold mb-6">Final PDF Preview</h2>
              <p className="text-sm text-gray-600 mb-6">
                Review your completed form before submitting
              </p>
              <div className="flex justify-center">
                <div className="shadow-lg">
                  {previewPdf && (
                    <PdfViewer 
                      pdfBytes={previewPdf.slice(0)} 
                      width={pdfWidth} 
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-4">
              <button
                onClick={async () => {
                  // Set loading state and clear preview
                  setLoading(true);
                  setShowPreview(false);
                  setPdfBytes(null);
                  
                  // Re-fetch the PDF to avoid detached buffer issues
                  try {
                    if (pdfUrl.startsWith('http://') || pdfUrl.startsWith('https://')) {
                      // Reload from URL
                      const response = await fetch(pdfUrl);
                      const bytes = await response.arrayBuffer();
                      setPdfBytes(bytes);
                    } else {
                      // If it was uploaded, we can't reload it - just go back to preview
                      setError('Cannot reload uploaded file. Please re-upload if needed.');
                    }
                  } catch (err) {
                    console.error('Error reloading PDF:', err);
                    setError('Failed to reload PDF');
                  } finally {
                    setLoading(false);
                  }
                }}
                className="px-6 py-3 bg-gray-500 text-white rounded-lg hover:bg-gray-600"
              >
                ← Back to Edit
              </button>
              <button
                onClick={handleDownload}
                className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                Download PDF
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {submitting ? 'Submitting...' : 'Submit PDF'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
