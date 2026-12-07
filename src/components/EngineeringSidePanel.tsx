import React, { useState } from 'react';
import {
  CameraDevice,
  CameraLegendOverride,
  ElectricFence,
  NetworkAntenna,
  AudioAlarmDevice,
  WiringRoute,
  ProjectMetadata,
  CadTheme,
  CameraInsertionPreset
} from '../types/cad';
import { NotesEditor } from './NotesEditor';
import { notesText } from '../utils/notes';
import { buildDynamicSymbology } from '../utils/symbology';
import {
  FileText,
  Shield,
  ChevronRight,
  ChevronLeft,
  PenTool,
  Printer,
  FileSpreadsheet,
  Save,
  Compass, X
} from 'lucide-react';

interface EngineeringSidePanelProps {
  cameras: CameraDevice[];
  antennas: NetworkAntenna[];
  audioAlarms: AudioAlarmDevice[];
  fences: ElectricFence[];
  wiring: WiringRoute[];
  structuresCount: number;
  cameraPreset: CameraInsertionPreset;
  metadata: ProjectMetadata;
  setMetadata: React.Dispatch<React.SetStateAction<ProjectMetadata>>;
  theme: CadTheme;
  onOpenSignatureModal: () => void;
  onExportPdf: () => void;
  onSaveProjectJson?: () => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export const EngineeringSidePanel: React.FC<EngineeringSidePanelProps> = ({
  cameras,
  antennas,
  audioAlarms,
  fences,
  wiring,
  structuresCount,
  cameraPreset,
  metadata,
  setMetadata,
  onOpenSignatureModal,
  onExportPdf,
  onSaveProjectJson,
  isOpen,
  setIsOpen
}) => {
  const [activeTab, setActiveTab] = useState<'glosas' | 'notas' | 'resumen'>('glosas');

  const { rows: dynamicSymRows } = buildDynamicSymbology(
    cameras,
    audioAlarms,
    antennas,
    fences,
    structuresCount,
    cameraPreset, wiring, metadata.cameraLegendOverrides
  );


  const hiddenRows = new Set(metadata.hiddenLegendRowIds);
  const visibleRowCount = dynamicSymRows.filter(row => !hiddenRows.has(row.id)).length;

  const setLegendRowHidden = (id: string, hidden: boolean) => {
    setMetadata(prev => {
      const ids = new Set(prev.hiddenLegendRowIds);
      if (hidden) ids.add(id);
      else ids.delete(id);
      return { ...prev, hiddenLegendRowIds: ids.size ? [...ids] : undefined };
    });
  };

  const updateCameraLegend = (key: string, change?: CameraLegendOverride) => {
    setMetadata(prev => {
      const overrides = { ...prev.cameraLegendOverrides };
      const next = change ? { ...overrides[key], ...change } : undefined;
      if (next?.title || next?.count !== undefined) overrides[key] = next;
      else delete overrides[key];
      return { ...prev, cameraLegendOverrides: Object.keys(overrides).length ? overrides : undefined };
    });
  };

  return (
    <div
      className={`workspace-panel shrink-0 relative bg-white border-l border-stone-200 flex flex-col h-full transition-all duration-200 z-30 shadow-md text-slate-800 ${
        isOpen ? 'w-80' : 'w-10'
      }`}
    >
      <button
        onClick={() => setIsOpen(!isOpen)}
        title={isOpen ? 'Cerrar cajetín' : 'Abrir cajetín'}
        aria-label={isOpen ? 'Cerrar cajetín' : 'Abrir cajetín'}
        className="absolute right-2 top-2 z-40 w-8 h-8 bg-white border border-stone-300 hover:border-sky-500 text-sky-600 rounded-full flex items-center justify-center shadow-md transition-transform hover:scale-105 cursor-pointer"
      >
        {isOpen ? <X className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      {!isOpen ? (
        <div
          onClick={() => setIsOpen(true)}
          className="flex-1 flex flex-col items-center py-6 gap-8 select-none cursor-pointer hover:bg-stone-50"
        >
          <div className="transform -rotate-90 origin-center text-xs font-mono font-bold tracking-widest text-slate-600 whitespace-nowrap mt-16">
            VIÑETA Y SIMBOLOGÍA
          </div>
          <FileText className="w-4 h-4 text-sky-600 mt-16" />
        </div>
      ) : (
        <div className="flex flex-col h-full overflow-hidden">
          <div className="p-3.5 pr-11 border-b border-stone-200 bg-stone-50">
            <div className="flex items-center gap-2 mb-1">
              <div className="p-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-600">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900 tracking-wide uppercase">
                  Cajetín y Simbología
                </h3>

              </div>
            </div>

            <div className="mt-2.5 flex gap-1.5">
              <button
                onClick={onOpenSignatureModal}
                className="flex items-center justify-center gap-1 py-1.5 px-2 bg-white hover:bg-stone-100 text-slate-700 border border-stone-300 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer"
                title="Firmar o sellar plano"
              >
                <PenTool className="w-3.5 h-3.5 text-sky-600" />
                <span>Firma</span>
              </button>
            </div>
          </div>

          <div className="flex border-b border-stone-200 bg-stone-50/60 text-xs">
            <button
              onClick={() => setActiveTab('glosas')}
              className={`flex-1 py-2 px-2 text-center font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'glosas'
                  ? 'border-sky-600 text-sky-700 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Viñeta / Glosas
            </button>
            <button
              onClick={() => setActiveTab('resumen')}
              className={`flex-1 py-2 px-2 text-center font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'resumen'
                  ? 'border-sky-600 text-sky-700 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Simbología ({visibleRowCount})
            </button>
            <button
              onClick={() => setActiveTab('notas')}
              className={`flex-1 py-2 px-2 text-center font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'notas'
                  ? 'border-sky-600 text-sky-700 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Notas
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
            {activeTab === 'glosas' && (
              <div className="space-y-3">
                {/* Control de Orientación del Norte en el Plano */}
                <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-purple-950 flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-purple-700" />
                      Orientación del Norte (Lámina)
                    </span>
                    <span className="font-mono font-bold text-purple-800 bg-white border border-purple-200 px-2 py-0.5 rounded text-[11px]">
                      {Math.round(metadata.northAngle || 0)}°
                    </span>
                  </div>

                  <input
                    type="range"
                    min="0"
                    max="359"
                    value={metadata.northAngle || 0}
                    onChange={e =>
                      setMetadata(prev => ({ ...prev, northAngle: Number(e.target.value) }))
                    }
                    className="w-full accent-purple-600 cursor-pointer"
                  />

                  <div className="grid grid-cols-4 gap-1 pt-0.5">
                    {[
                      { label: 'N 0°', val: 0 },
                      { label: 'E 90°', val: 90 },
                      { label: 'S 180°', val: 180 },
                      { label: 'O 270°', val: 270 }
                    ].map(btn => (
                      <button
                        key={btn.val}
                        type="button"
                        onClick={() =>
                          setMetadata(prev => ({ ...prev, northAngle: btn.val }))
                        }
                        className={`py-1 text-[10px] font-mono font-semibold rounded text-center transition-colors cursor-pointer ${
                          Math.round(metadata.northAngle || 0) === btn.val
                            ? 'bg-purple-600 text-white shadow-2xs'
                            : 'bg-white hover:bg-purple-100 text-purple-900 border border-purple-200'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Marca del cajetín
                  </label>
                  <p className="text-sm font-bold text-slate-900">ASSUR CHILE</p>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Proyecto
                  </label>
                  <input
                    type="text"
                    value={metadata.projectName}
                    onChange={e =>
                      setMetadata(prev => ({ ...prev, projectName: e.target.value }))
                    }
                    className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-mono text-xs focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Cliente / Mandante
                  </label>
                  <input
                    type="text"
                    value={metadata.clientName}
                    onChange={e =>
                      setMetadata(prev => ({ ...prev, clientName: e.target.value }))
                    }
                    className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-mono text-xs focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Contenido de Lámina
                  </label>
                  <input
                    type="text"
                    value={metadata.location}
                    onChange={e => setMetadata(prev => ({ ...prev, location: e.target.value }))}
                    className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-mono text-xs focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Título Inferior de Planta
                  </label>
                  <input
                    type="text"
                    value={
                      metadata.drawingTitle ||
                      'PLANTA GENERAL - UBICACIÓN DE CÁMARAS CCTV Y BOCINAS'
                    }
                    onChange={e =>
                      setMetadata(prev => ({ ...prev, drawingTitle: e.target.value }))
                    }
                    className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-mono text-xs focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Lámina N°
                    </label>
                    <input
                      type="text"
                      value={metadata.sheetNumber}
                      onChange={e =>
                        setMetadata(prev => ({ ...prev, sheetNumber: e.target.value }))
                      }
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2 py-1.5 text-slate-900 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Revisión
                    </label>
                    <input
                      type="text"
                      value={metadata.revision}
                      onChange={e => setMetadata(prev => ({ ...prev, revision: e.target.value }))}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2 py-1.5 text-slate-900 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Escala
                    </label>
                    <input
                      type="text"
                      value={metadata.scale}
                      onChange={e => setMetadata(prev => ({ ...prev, scale: e.target.value }))}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2 py-1.5 text-slate-900 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Fecha
                    </label>
                    <input
                      type="text"
                      value={metadata.date}
                      onChange={e => setMetadata(prev => ({ ...prev, date: e.target.value }))}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-2 py-1.5 text-slate-900 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'notas' && (
              <NotesEditor metadata={metadata} onSave={runs => setMetadata(prev => ({ ...prev, projectNotes: notesText(runs).split('\n'), projectNotesRich: runs }))} />
            )}

            {activeTab === 'resumen' && (
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-stone-200">
                  <span className="font-bold text-slate-800 uppercase text-[11px] flex items-center gap-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-sky-600" />
                    <span>Simbología Dinámica del Plano</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">CANT.</span>
                </div>

                <div className="space-y-2 text-[11px]">
                  <p className="text-slate-600">Puedes ocultar filas de la leyenda del plano y del PDF. Deja un campo vacío para usar su valor automático.</p>
                  {dynamicSymRows.length === 0 && <p className="text-slate-600">Agrega equipos al plano para ver su simbología.</p>}
                  {dynamicSymRows.map(row => {
                    if (hiddenRows.has(row.id)) {
                      return (
                        <div key={row.id} className="flex items-center justify-between gap-2 border-b border-stone-200 py-2">
                          <div className="min-w-0">
                            <div className="break-words font-semibold text-slate-700">{row.title}</div>
                            <div className="text-slate-600">{row.subtitle} · Oculta</div>
                          </div>
                          <button type="button" className="action-button" onClick={() => setLegendRowHidden(row.id, false)}>Mostrar</button>
                        </div>
                      );
                    }
                    const hideButton = (
                      <button type="button" className="action-button" onClick={() => setLegendRowHidden(row.id, true)}>Ocultar</button>
                    );
                    const group = row.cameraGroup;
                    if (group) {
                      const override = metadata.cameraLegendOverrides?.[group.key];
                      return (
                        <fieldset key={row.id} className="space-y-2 border-b border-stone-200 pb-3">
                          <legend className="font-bold text-slate-800">
                            <span aria-hidden="true" className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-black/20" style={{ backgroundColor: row.color }} />
                            {group.title}
                          </legend>
                          <div className="text-slate-600">{row.subtitle} · En el plano: {group.count}</div>
                          <div className="grid grid-cols-[minmax(0,1fr)_4.5rem] gap-2">
                            <label>Nombre
                              <input className="form-control" type="text" maxLength={80} placeholder={group.title}
                                defaultValue={override?.title ?? ''}
                                key={override?.title ?? ''}
                                onBlur={event => updateCameraLegend(group.key, { title: event.target.value.trim() || undefined })}
                                onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
                            </label>
                            <label>Cantidad
                              <input className="form-control" type="number" min={1} max={9999} step={1} placeholder={String(group.count)}
                                defaultValue={override?.count ?? ''}
                                key={override?.count ?? ''}
                                onBlur={event => {
                                  const input = event.currentTarget;
                                  if (!input.validity.valid) {
                                    input.value = String(override?.count ?? '');
                                    return;
                                  }
                                  updateCameraLegend(group.key, { count: input.value === '' ? undefined : input.valueAsNumber });
                                }}
                                onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
                            </label>
                          </div>
                          <div className="flex flex-wrap gap-2">
                          {hideButton}
                          {override && <button type="button" className="action-button" onClick={() => updateCameraLegend(group.key)}>Restablecer valores</button>}
                          </div>
                        </fieldset>
                      );
                    }
                    return (

                    <div
                      key={row.id}
                      className="flex justify-between items-center py-1 border-b border-stone-200/60 last:border-0"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/20 shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate">{row.title}</div>
                          <div className="text-[10px] text-slate-500 truncate">{row.subtitle}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 tabular-nums">{row.count}</span>
                        {hideButton}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
