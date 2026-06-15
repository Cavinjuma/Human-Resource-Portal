import React, { useState, useRef } from 'react';
import { importApi } from '../../api/client';
import {
  Upload, FileText, CheckCircle, XCircle,
  AlertTriangle, Download, Users, RefreshCw
} from 'lucide-react';

const ImportEmployees = () => {
  const [file,    setFile]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState(null);
  const [error,   setError]   = useState(null);
  const [dragOver,setDragOver]= useState(false);
  const inputRef = useRef(null);

  const handleFileSelect = (selected) => {
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith('.csv')) {
      setError('Please select a valid .csv file.');
      return;
    }
    setFile(selected);
    setResult(null);
    setError(null);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFileSelect(e.dataTransfer.files[0]);
  };

  const handleUpload = async () => {
    if (!file) { setError('Please select a CSV file first.'); return; }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await importApi.uploadCSV(file);
      setResult(response.data);
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.details || 'Upload failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const downloadTemplate = () => {
    const rows = [
      'employee_id,name,email,role,department_name,position,phone,address,next_of_kin,join_date,status',
      'E001,John Doe,john.doe@example.com,employee,Engineering,Team Lead,+254767879832,123 Drive Inn,Jane Doe,2023-01-15,active',
      'E002,Jane Smith,jane.smith@example.com,employee,Operations,Intern,+254789453276,456 Oak Ave,Tom Smith,2024-02-01,active',
      'E003,Bob Johnson,bob@example.com,employee,Finance,Developer,+254722998756,789 Pine Rd,,2024-03-10,active',
      'E004,Samson Kitai,samson@example.com,employee,Marketing,Lead Marketer,+254798002187,342 Koinange St,Delilah,2024-03-10,active',
    ].join('\r\n');

    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'employees-import-template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const hasErrors   = result?.errors?.length > 0;
  const allFailed   = result && result.inserted === 0 && result.updated === 0 && hasErrors;
  const partialFail = result && (result.inserted > 0 || result.updated > 0) && hasErrors;

  return (
    <div className="max-w-3xl mx-auto space-y-6">

      {/* ── Page header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Import Employees</h1>
          <p className="text-sm text-gray-500 mt-1">
            Bulk-register employees from a CSV file. New accounts receive a temporary password:{' '}
            <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs font-mono">Temp@123</code>
          </p>
        </div>
        <button
          onClick={downloadTemplate}
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700 border border-blue-200 hover:border-blue-300 bg-blue-50 hover:bg-blue-100 px-3 py-2 rounded-lg transition-all"
        >
          <Download size={15} /> Download Template
        </button>
      </div>

      {/* ── CSV column reference ── */}
      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Required & optional CSV columns</p>
        <div className="flex flex-wrap gap-2">
          {[
            { col: 'employee_id', req: true },
            { col: 'name',        req: true },
            { col: 'email',       req: true },
            { col: 'role',        req: false },
            { col: 'department_name', req: false },
            { col: 'position',    req: false },
            { col: 'phone',       req: false },
            { col: 'address',     req: false },
            { col: 'next_of_kin', req: false },
            { col: 'join_date',   req: false },
            { col: 'status',      req: false },
          ].map(({ col, req }) => (
            <span
              key={col}
              className={`text-xs font-mono px-2 py-0.5 rounded-full border ${
                req
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-white border-gray-200 text-gray-500'
              }`}
            >
              {col}{req ? ' *' : ''}
            </span>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-2">
          * Required &nbsp;·&nbsp; role: <code>employee</code> | <code>admin</code> (default: employee) &nbsp;·&nbsp;
          status: <code>active</code> | <code>resigned</code> | <code>suspended</code> | <code>expelled</code> (default: active)
        </p>
      </div>

      {/* ── Drop zone ── */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
          dragOver
            ? 'border-blue-400 bg-blue-50'
            : file
            ? 'border-green-400 bg-green-50'
            : 'border-gray-300 bg-white hover:border-blue-300 hover:bg-blue-50/40'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => handleFileSelect(e.target.files[0])}
        />

        {file ? (
          <div className="flex flex-col items-center gap-2">
            <FileText size={36} className="text-green-500" />
            <p className="font-medium text-green-700">{file.name}</p>
            <p className="text-xs text-green-500">{(file.size / 1024).toFixed(1)} KB · Click to change</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload size={36} className="text-gray-300" />
            <p className="font-medium text-gray-600">Drop your CSV file here</p>
            <p className="text-sm text-gray-400">or click to browse</p>
          </div>
        )}
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700">
          <XCircle size={18} className="flex-shrink-0 mt-0.5" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* ── Action buttons ── */}
      <div className="flex gap-3">
        <button
          onClick={handleUpload}
          disabled={!file || loading}
          className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl font-medium text-sm transition-all ${
            !file || loading
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
          }`}
        >
          {loading ? (
            <><RefreshCw size={16} className="animate-spin" /> Importing…</>
          ) : (
            <><Upload size={16} /> Import Employees</>
          )}
        </button>
        {(file || result || error) && (
          <button
            onClick={handleReset}
            className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50 text-sm font-medium transition-all"
          >
            Reset
          </button>
        )}
      </div>

      {/* ── Results ── */}
      {result && (
        <div className="space-y-4">

          {/* Summary banner */}
          <div className={`flex items-start gap-3 p-4 rounded-xl border ${
            allFailed   ? 'bg-red-50 border-red-200 text-red-700' :
            partialFail ? 'bg-yellow-50 border-yellow-200 text-yellow-700' :
                          'bg-green-50 border-green-200 text-green-700'
          }`}>
            {allFailed   ? <XCircle size={18} className="flex-shrink-0 mt-0.5" /> :
             partialFail ? <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" /> :
                           <CheckCircle size={18} className="flex-shrink-0 mt-0.5" />}
            <span className="text-sm font-medium">{result.summary}</span>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Registered',  value: result.inserted, color: 'text-green-600 bg-green-50 border-green-100' },
              { label: 'Updated',     value: result.updated,  color: 'text-blue-600  bg-blue-50  border-blue-100'  },
              { label: 'Errors',      value: result.errors?.length ?? 0, color: 'text-red-600 bg-red-50 border-red-100' },
            ].map(({ label, value, color }) => (
              <div key={label} className={`flex flex-col items-center py-4 rounded-xl border ${color}`}>
                <span className="text-2xl font-bold">{value}</span>
                <span className="text-xs font-medium mt-0.5 opacity-80">{label}</span>
              </div>
            ))}
          </div>

          {/* Note about new accounts */}
          {result.inserted > 0 && (
            <div className="flex items-center gap-2 text-sm text-gray-500 bg-gray-50 border border-gray-100 rounded-xl px-4 py-3">
              <Users size={15} className="flex-shrink-0 text-blue-500" />
              New employees can log in immediately using their email and the temporary password{' '}
              <code className="bg-white border border-gray-200 px-1.5 py-0.5 rounded text-xs font-mono text-gray-700">Temp@123</code>
            </div>
          )}

          {/* Per-row errors */}
          {hasErrors && (
            <div>
              <h3 className="text-sm font-semibold text-red-600 mb-2">
                Row errors ({result.errors.length})
              </h3>
              <div className="max-h-64 overflow-y-auto rounded-xl border border-red-100 divide-y divide-red-50">
                {result.errors.map((err, idx) => (
                  <div key={idx} className="flex items-start gap-3 px-4 py-2.5 text-sm hover:bg-red-50/50">
                    <span className="text-red-400 font-mono text-xs mt-0.5 flex-shrink-0">Row {err.row}</span>
                    <span className="text-gray-500 font-mono text-xs mt-0.5 flex-shrink-0">{err.employee_id}</span>
                    <span className="text-red-600">{err.error}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ImportEmployees;
