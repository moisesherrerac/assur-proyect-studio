import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextLabel, distanceLabel, validateProject, cleanSampleIdentity } from '../src/utils/project';
import { buildEquipmentRows, equipmentCsv, summarizeEquipment, createEquipmentPdf } from '../src/utils/equipmentReport';
import { example } from './fixture';
import { fitNotes, getNoteRuns, notesText, sliceNoteRuns, wrapNotes } from '../src/utils/notes';
import { createCadBlueprintPdf } from '../src/utils/pdfExport';

test('formatted notes round-trip with plain legacy compatibility and reject HTML fields', () => {
  const runs = [{text:'Título\n',bold:true},{text:'Condiciones ',italic:true},{text:'finales.',underline:true}];
  const metadata = {...example.metadata,projectNotes:notesText(runs).split('\n'),projectNotesRich:runs};
  assert.deepEqual(getNoteRuns(validateProject({...example,metadata}).metadata),runs);
  assert.equal(notesText(getNoteRuns({...metadata,projectNotes:['Actualizado']})),'Actualizado');
  for (const invalid of [[{text:'A',bold:'yes'}],[{text:'A',html:'<script>'}],['texto']]) {
    assert.throws(()=>validateProject({...example,metadata:{...metadata,projectNotesRich:invalid}}));
  }
});

test('notes continue after five paragraphs without losing text, styles or long words', () => {
  const runs = [{text:'Uno\nDos\nTres\nCuatro\nCinco\nSeis\n\n',bold:true},{text:'Árboles y preparación del terreno. '+'x'.repeat(120),italic:true,underline:true}];
  const measure = (text: string, _run: unknown, size: number) => text.length*size*0.5;
  const fit = fitNotes(runs,100,100,measure);
  const offset = fit.lines.at(-1)!.endOffset;
  assert.ok(fit.remainder.length);
  assert.equal(notesText(runs).slice(0,offset)+notesText(fit.remainder),notesText(runs));
  assert.equal(notesText(sliceNoteRuns(runs,offset)),notesText(fit.remainder));
  const lines = wrapNotes(runs,100,14,measure);
  assert.equal(lines.at(-1)!.endOffset,notesText(runs).length);
  for (const line of lines) assert.ok(notesText(line.runs).length*7<=100);
  assert.ok(lines.some(line=>line.runs.some(r=>r.italic&&r.underline)));
  assert.equal(fitNotes([{text:'Nota breve'}],300,200,measure).remainder.length,0);
});

test('blueprint PDF adds readable continuation pages only when notes overflow', async () => {
  const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';
  const options={...example,theme:'technical-white' as any,blueprintCanvas:{toDataURL:()=>pixel} as any};
  const single=await createCadBlueprintPdf(options);
  assert.equal(single.getNumberOfPages(),1);
  const runs=[{text:('Nota extensa con énfasis.\n').repeat(120),bold:true,italic:true,underline:true}];
  const doc=await createCadBlueprintPdf({...options,format:'a4',blueprintCanvas:{toDataURL:()=>pixel,notesContinuation:runs} as any});
  assert.ok(doc.getNumberOfPages()>=5);
  assert.match(doc.output(),/Helvetica-BoldOblique/);
});

test('equipment codes stay unique after deleting an intermediate code', () => {
  assert.equal(nextLabel('CN', [{label:'CN-01'}, {label:'CN-03'}]), 'CN-02');
  assert.equal(nextLabel('CN', [{label:'cn-01'}, {label:' CN-02 '}]), 'CN-03');
});
test('distance labels require calibration', () => {
  assert.match(distanceLabel(100), /sin calibrar/);
  assert.equal(distanceLabel(100, 0.2), '20 m');
});
test('valid original and extended projects can be opened', () => {
  assert.equal(validateProject({...example,version:'2.4'}).cameras.length, 3);
  assert.equal(validateProject({metadata:example.metadata,cameras:[],rawImageSrc:null}).rawImageSrc, null);
});
test('unrelated JSON, malformed arrays and geometry are rejected before use', () => {
  for (const value of [{}, {metadata:{},cameras:'wrong'}, {...example,cameras:[{...example.cameras[0],x:'400'}]}, {...example,cameras:[{...example.cameras[0],range:NaN}]}, {...example,cameras:[{...example.cameras[0],type:'alien'}]}, {...example,metadata:{...example.metadata,metersPerUnit:-1}}, {...example,rawImageSrc:'https://example.com/map.png'}, {...example,version:'99.0'}]) {
    assert.throws(()=>validateProject(value));
  }
});
test('duplicate object identifiers are rejected', () => {
  assert.throws(()=>validateProject({...example,cameras:[example.cameras[0],example.cameras[0]]}));
});
test('report keeps equipment units separate from calibrated route lengths', () => {
  const rows=buildEquipmentRows(example);
  assert.equal(rows.length,8);
  assert.equal(rows.filter(r=>r.unit==='un').length,6);
  assert.equal(rows.find(r=>r.code==='RUTA-01')?.quantity,60);
  assert.equal(rows.find(r=>r.code==='CERCO-01')?.quantity,50);
  assert.equal(rows.find(r=>r.code==='CN-01')?.glosa,example.cameras[0].glosa);
  assert.equal(summarizeEquipment(rows).find(r=>r.type==='Cámara PTZ')?.status,'Reubicar');
});
test('uncalibrated routes are reported as segments, with no fictitious meters', () => {
  const rows=buildEquipmentRows({...example,metadata:{...example.metadata,metersPerUnit:undefined}});
  const route=rows.find(r=>r.code==='RUTA-01')!;
  assert.equal(route.unit,'tramo');assert.equal(route.quantity,1);
});
test('custom glosas and notes survive serialization', () => {
  const copy=validateProject(JSON.parse(JSON.stringify(example)));
  assert.equal(buildEquipmentRows(copy).find(r=>r.code==='CN-01')?.glosa,example.cameras[0].glosa);
});
test('CSV supports Spanish accents, quotes and blocks spreadsheet formulas', () => {
  const csv=equipmentCsv({...example,cameras:[{...example.cameras[0],glosa:'=HYPERLINK("x")'}]});
  assert.ok(csv.startsWith('\uFEFF')); assert.match(csv,/Ubicación/);
  assert.match(csv,/'=HYPERLINK\(""x""\)/); assert.match(csv,/Código/);
});
test('professional details entered by the user are preserved', () => {
  const metadata={...example.metadata,engineerName:'Responsable del proyecto',engineerLicense:'Registro propio'};
  assert.deepEqual(cleanSampleIdentity(metadata),metadata);
});
test('long glosas paginate without throwing or losing equipment', async () => {
  const many=Array.from({length:45},(_,i)=>({...example.cameras[0],id:`c-${i}`,label:`CN-${i+1}`,glosa:('Descripción de equipo y ubicación a revisar en terreno. ').repeat(20)}));
  const doc=await createEquipmentPdf({...example,cameras:many});
  assert.ok(doc.getNumberOfPages()>5);
  const content=doc.output(); assert.match(content,/CN-45/);
});


import { buildDynamicSymbology } from '../src/utils/symbology';
import { FENCE_PROFILES, fenceProfile, fenceTypeForTool, isElectricFenceTool } from '../src/utils/fences';
test('an empty plan has no placeholder symbols or zero-count legend rows',()=>{
  const result=buildDynamicSymbology([],[],[],[],0,{color:'#0284c7',prefix:'CN',categoryLabel:'NUEVA',status:'nueva'});
  assert.deepEqual(result,{rows:[],codeSummaryLines:[]});
});
test('legend follows added and removed equipment including sirens, racks and routes',()=>{
  const rowFor=(c:any[]=[],a:any[]=[],w:any[]=[])=>buildDynamicSymbology(c,a,[],[],0,undefined,w).rows;
  assert.equal(rowFor([example.cameras[0]]).length,1);
  assert.equal(rowFor()[0],undefined);
  const rows=rowFor([], [...example.audioAlarms,{...example.audioAlarms[0],id:'sir',type:'siren-strobe'}], example.wiring);
  assert.ok(rows.some(r=>r.symbolKind==='siren'));
  assert.ok(rows.some(r=>r.symbolKind==='rack'));
  assert.ok(rows.some(r=>r.symbolKind==='wiring'));
  assert.ok(rows.every(r=>r.count>0));assert.ok(!rows.some(r=>r.symbolKind==='camera-bullet'));
});
test('three fence supports retain distinct colors, patterns and symbols in saved projects and reports',()=>{
  assert.equal(new Set(FENCE_PROFILES.map(p=>p.color)).size,3);
  assert.equal(new Set(FENCE_PROFILES.map(p=>p.marker)).size,3);
  assert.equal(new Set(FENCE_PROFILES.map(p=>JSON.stringify(p.dash))).size,3);
  const fences=FENCE_PROFILES.map(p=>({...example.fences[0],id:`f-${p.type}`,mountingType:p.type,color:p.color}));
  const project=validateProject(JSON.parse(JSON.stringify({...example,fences})));
  assert.deepEqual(project.fences.map((f:any)=>f.mountingType),['madera','metal','muro']);
  const rows=buildDynamicSymbology([],[],[],project.fences,0).rows;
  assert.equal(rows.length,3);assert.ok(rows.every(r=>r.count===1));
  assert.deepEqual(rows.map(r=>r.fenceMountingType),['madera','metal','muro']);
  const report=buildEquipmentRows({...example,fences}).filter(r=>r.kind==='fences');
  assert.equal(new Set(report.map(r=>r.type)).size,3);
  for(const p of FENCE_PROFILES){assert.ok(isElectricFenceTool(`electric-fence-${p.type}`));assert.equal(fenceTypeForTool(`electric-fence-${p.type}`),p.type);}
});
test('older fences are preserved without assigning an invented support',()=>{
  const legacy=validateProject(JSON.parse(JSON.stringify(example))).fences[0];
  assert.equal(legacy.mountingType,undefined);assert.equal(fenceProfile(legacy.mountingType).label,'Soporte sin especificar');
  assert.throws(()=>validateProject({...example,fences:[{...legacy,mountingType:'otro'}]}));
});


import {fenceLabelAnchor} from '../src/utils/fences';
test('fence line and label settings survive editable project serialization',()=>{
  const fence={...example.fences[0],strokeWidth:7.5,labelText:'Acceso norte — tramo nuevo',labelFontSize:18,labelOffsetX:95,labelOffsetY:-70,showLabel:true,showWarningSigns:false};
  const restored=validateProject(JSON.parse(JSON.stringify({...example,fences:[fence]}))).fences[0];
  assert.deepEqual(restored,fence);
  assert.equal(validateProject(example).fences[0].strokeWidth,undefined);
});
test('fence label anchors follow half the route length, including degenerate routes',()=>{
  assert.deepEqual(fenceLabelAnchor([{x:0,y:0},{x:100,y:0},{x:100,y:300}]),{x:100,y:100});
  assert.deepEqual(fenceLabelAnchor([{x:3,y:5},{x:3,y:5}]),{x:3,y:5});
  assert.equal(fenceLabelAnchor([]),null);
});
test('invalid fence line and label settings are rejected before loading',()=>{
  for(const patch of [{strokeWidth:0},{strokeWidth:11},{labelFontSize:30},{labelText:'x'.repeat(161)},{showLabel:'true'},{showWarningSigns:1}])
    assert.throws(()=>validateProject({...example,fences:[{...example.fences[0],...patch}]}));
});


import {placePlanPoint,visibleGridStep} from '../src/utils/placement';
test('free placement preserves exact positions instead of forcing coarse grid coordinates',()=>{
  const point={x:117.375,y:221.625};
  assert.deepEqual(placePlanPoint(point),point);
  assert.deepEqual(placePlanPoint(point,false,70,{x:52,y:52}),point);
  assert.notEqual(placePlanPoint({x:117.375,y:221.625}).x,placePlanPoint({x:118.375,y:221.625}).x);
});
test('fine grid supports one and two unit placement using the plan origin',()=>{
  const origin={x:52,y:52};
  assert.deepEqual(placePlanPoint({x:58.2,y:59.3},true,1,origin),{x:58,y:59});
  assert.deepEqual(placePlanPoint({x:58.2,y:59.3},true,2,origin),{x:58,y:60});
  assert.deepEqual(placePlanPoint({x:58.2,y:59.3},true,5,origin),{x:57,y:57});
});
test('guide density changes with zoom while fine placement resolution stays fixed',()=>{
  for(const zoom of [0.2,0.5,1,4.5]){
    const guide=visibleGridStep(1,zoom);
    assert.ok(guide*zoom>=10);assert.ok(guide<=Math.ceil(10/zoom));
    assert.deepEqual(placePlanPoint({x:101.1,y:102.2},true,1),{x:101,y:102});
  }
});


test('layer route totals use real geometry and the same project calibration as the report', async () => {
  const {routeLength}=await import('../src/utils/workspace');
  const units=routeLength([{points:[{x:0,y:0},{x:30,y:40},{x:60,y:40}]},{points:[]}]);
  assert.equal(units,80);
  assert.equal(distanceLabel(units,0.25),'20 m');
  assert.match(distanceLabel(units),/80 u · sin calibrar/);
});

test('a polygon needs three points and a fence or route needs two', async () => {
  const {minimumVertices}=await import('../src/utils/workspace');
  assert.equal(minimumVertices('draw-building'),3);
  assert.equal(minimumVertices('draw-perimeter'),3);
  assert.equal(minimumVertices('electric-fence-madera'),2);
  assert.equal(minimumVertices('wiring-conduit'),2);
});

test('rotated callouts match the visible label and preserve the angle in saved plans', async () => {
  const { labelContains } = await import('../src/utils/labelGeometry');
  const box = { x: 100, y: 100, width: 80, height: 20 };
  assert.equal(labelContains({ x: 100, y: 135 }, box, 90), true);
  assert.equal(labelContains({ x: 135, y: 100 }, box, 90), false);
  const camera = { ...example.cameras[0], labelRotation: -45, labelOffsetX: 150, labelOffsetY: 60 };
  const document = { ...example, cameras: [camera] };
  assert.deepEqual(validateProject(JSON.parse(JSON.stringify(document))).cameras[0], camera);
  assert.throws(() => validateProject({ ...document, cameras: [{ ...camera, labelRotation: '45' }] }));
});

test('camera models keep separate legend symbols and panoramic coverage stays at 180 degrees', async () => {
  const { CAMERA_MODELS, cameraCoverageAngle } = await import('../src/utils/cameraModels');
  const cameras = (Object.keys(CAMERA_MODELS) as Array<keyof typeof CAMERA_MODELS>).map((type, index) => ({
    ...example.cameras[0], id: 'model-' + index, label: 'CN-0' + (index + 1), type,
  }));
  const project = validateProject(JSON.parse(JSON.stringify({ ...example, cameras })));
  const rows = buildDynamicSymbology(project.cameras, [], [], [], 0).rows;
  assert.equal(new Set(rows.map(row => row.symbolKind)).size, cameras.length);
  const panorama = cameras.find(camera => camera.type === 'camera-panoramic-180')!;
  assert.equal(cameraCoverageAngle({ ...panorama, fovAngle: 52 }), 180);
  assert.equal(cameraCoverageAngle(cameras[0]), cameras[0].fovAngle);
  assert.ok(buildEquipmentRows({ ...example, cameras }).some(row => row.type === 'Cámara panorámica 180°'));
});

test('point-to-point and omnidirectional antennas have their own legend symbols', () => {
  const antenna = example.antennas[0];
  const rows = buildDynamicSymbology([], [], [
    { ...antenna, type: 'antenna-ptp' },
    { ...antenna, id: 'omni', type: 'antenna-omni' },
  ], [], 0).rows;
  assert.deepEqual(rows.map(row => row.symbolKind), ['antenna-ptp', 'antenna-omni']);
});

test('camera legend edits follow their group and leave the actual inventory unchanged', () => {
  const build = (cameras: typeof example.cameras, overrides?: Record<string, { title?: string; count?: number }>) =>
    buildDynamicSymbology(cameras, [], [], [], 0, undefined, [], overrides);
  const initial = build(example.cameras);
  const group = initial.rows[0].cameraGroup!;
  const overrides = { [group.key]: { title: 'Acceso principal', count: 12 } };
  const saved = validateProject(JSON.parse(JSON.stringify({
    ...example, metadata: { ...example.metadata, cameraLegendOverrides: overrides },
  })));
  const reordered = build([...example.cameras].reverse(), saved.metadata.cameraLegendOverrides);
  const edited = reordered.rows.find(row => row.id === initial.rows[0].id)!;
  assert.equal(edited.title, 'Acceso principal');
  assert.equal(edited.count, 12);
  assert.equal(edited.cameraGroup?.count, group.count);
  assert.equal(saved.cameras.length, example.cameras.length);
  assert.equal(build(example.cameras).rows[0].count, group.count);
  assert.equal(build([], overrides).rows.length, 0);
  assert.throws(() => validateProject({
    ...example, metadata: { ...example.metadata, cameraLegendOverrides: { [group.key]: { count: -1 } } },
  }));
});

test('hidden legend rows are omitted from the sheet and code summary without removing equipment', () => {
  const build = (hidden: string[] = [], audio = example.audioAlarms) =>
    buildDynamicSymbology(example.cameras, audio, example.antennas, example.fences, 0, undefined, [], undefined, hidden);
  const full = build();
  const camera = full.rows.find(row => row.codePrefix === 'CN-##')!;
  const speaker = full.rows.find(row => row.symbolKind === 'speaker')!;
  const document = validateProject(JSON.parse(JSON.stringify({
    ...example, metadata: { ...example.metadata, hiddenLegendRowIds: [camera.id, speaker.id, 'sym-antenna-ptp'] },
  })));
  const extraSpeaker = { ...example.audioAlarms.find(device => device.type === 'speaker-horn')!, id: 'new-speaker', color: '#123456' };
  const visible = build(document.metadata.hiddenLegendRowIds, [extraSpeaker, ...example.audioAlarms]);
  assert.ok(!visible.rows.some(row => document.metadata.hiddenLegendRowIds.includes(row.id)));
  assert.equal(visible.rows.find(row => row.symbolKind === 'speaker')?.color, '#123456');
  assert.ok(!visible.codeSummaryLines.some(line => /^(CN|ANT)-##/.test(line)));
  assert.ok(build().rows.some(row => row.id === camera.id));
  assert.equal(document.cameras.length, example.cameras.length);
});
