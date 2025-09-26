// ----------------- Tabs -----------------
const tabs = document.querySelectorAll('.tab');
const contents = document.querySelectorAll('.content');

tabs.forEach(tab=>{
  tab.addEventListener('click', ()=>{
    tabs.forEach(t=>t.classList.remove('active'));
    tab.classList.add('active');

    const type = tab.dataset.type;
    contents.forEach(c=>c.classList.remove('active'));
    // Fix tab ID mapping
    const tabId = type === 'image' ? 'imageTab' : 'pdfTab';
    document.getElementById(tabId).classList.add('active');

    resetUI();
    selectedType = type;
    selectedFile = null;
  });
});

// ----------------- Elements -----------------
const fileInputPDF = document.getElementById("fileInputPDF");
const fileInputIMG = document.getElementById("fileInputIMG");
const uploadBtnPDF = document.getElementById("uploadBtnPDF");
const uploadBtnIMG = document.getElementById("uploadBtnIMG");
const compressBtn = document.getElementById("compressBtn");
const dropZonePDF = document.getElementById("dropZonePDF");
const dropZoneIMG = document.getElementById("dropZoneIMG");
const fileInfoPDF = document.getElementById("fileInfoPDF");
const fileInfoIMG = document.getElementById("fileInfoIMG");
const progress = document.getElementById("progress");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const result = document.getElementById("result");
const downloadLink = document.getElementById("downloadLink");
const origSizeEl = document.getElementById("origSize");
const newSizeEl = document.getElementById("newSize");

let selectedFile = null;
let selectedType = 'pdf';

// ----------------- Reset UI -----------------
function resetUI(){
  compressBtn.disabled = true;
  fileInfoPDF.textContent = "No PDF selected";
  fileInfoIMG.textContent = "No Image selected";
  progress.classList.add("hidden");
  result.classList.add("hidden");
}

function resetResult(){
  progress.classList.add("hidden");
  result.classList.add("hidden");
}

// ----------------- Upload Buttons -----------------
uploadBtnPDF.addEventListener("click", ()=> fileInputPDF.click());
uploadBtnIMG.addEventListener("click", ()=> fileInputIMG.click());

// ----------------- File Input -----------------
fileInputPDF.addEventListener("change", e=>{
  if(e.target.files.length) handleFile(e.target.files[0],'pdf');
});
fileInputIMG.addEventListener("change", e=>{
  if(e.target.files.length) handleFile(e.target.files[0],'image');
});

function handleFile(file,type){
  if(!file) return;
  selectedFile = file;
  selectedType = type;
  compressBtn.disabled = false;
  if(type==='pdf') fileInfoPDF.textContent = `${file.name} — ${(file.size/1024).toFixed(1)} KB`;
  else fileInfoIMG.textContent = `${file.name} — ${(file.size/1024).toFixed(1)} KB`;
  resetResult();
}

// ----------------- Drag & Drop -----------------
dropZonePDF.addEventListener('dragover', e=>{ e.preventDefault(); dropZonePDF.classList.add('dragover'); });
dropZonePDF.addEventListener('dragleave', ()=> dropZonePDF.classList.remove('dragover'));
dropZonePDF.addEventListener('drop', e=>{
  e.preventDefault();
  dropZonePDF.classList.remove('dragover');
  if(e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0],'pdf');
});

dropZoneIMG.addEventListener('dragover', e=>{ e.preventDefault(); dropZoneIMG.classList.add('dragover'); });
dropZoneIMG.addEventListener('dragleave', ()=> dropZoneIMG.classList.remove('dragover'));
dropZoneIMG.addEventListener('drop', e=>{
  e.preventDefault();
  dropZoneIMG.classList.remove('dragover');
  if(e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0],'image');
});

// ----------------- Compress Button -----------------
compressBtn.addEventListener('click', async ()=>{
  if(!selectedFile) return;
  compressBtn.disabled = true;
  progress.classList.remove('hidden');
  progressBar.style.width = "0%";
  progressText.textContent = "🚀 Starting compression...";

  try {
    if(selectedType==='pdf'){
      const sizeRange = document.getElementById('pdfSize').value.split('-').map(Number);
      const maxWidth = parseInt(document.getElementById('pdfMaxWidth').value,10);
      await compressPDF(selectedFile,sizeRange,maxWidth);
    } else {
      const sizeRange = document.getElementById('imgSize').value.split('-').map(Number);
      const maxWidth = parseInt(document.getElementById('imgMaxWidth').value,10);
      await compressImage(selectedFile,sizeRange,maxWidth);
    }
  } catch(err){
    progressText.textContent = "❌ Compression failed: "+err.message;
    compressBtn.disabled = false;
  }
});

// ----------------- Show Result -----------------
function showResult(blob){
  origSizeEl.textContent = `${(selectedFile.size/1024).toFixed(1)} KB`;
  newSizeEl.textContent = `${(blob.size/1024).toFixed(1)} KB`;
  downloadLink.href = URL.createObjectURL(blob);
  downloadLink.download = selectedFile.name.replace(/\.[^/.]+$/, "") + "_compressed." + (selectedType==="pdf"?"pdf":"jpg");
  result.classList.remove("hidden");
  progress.classList.add("hidden");
  compressBtn.disabled = false;
}

// ----------------- PDF Compression -----------------
async function compressPDF(file, sizeRange, maxWidth){
  const [minKB,maxKB] = sizeRange;
  let quality = 0.9, step = 0.1, blob, sizeKB;

  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({data}).promise;

  for(let i=0;i<20;i++){
    const pdfDoc = await PDFLib.PDFDocument.create();
    for(let p=1;p<=pdf.numPages;p++){
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({scale:1});
      const scale = maxWidth/viewport.width;
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width*scale; canvas.height = viewport.height*scale;
      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport: page.getViewport({scale}) }).promise;
      const imgData = canvas.toDataURL('image/jpeg', quality);
      const jpgImage = await pdfDoc.embedJpg(imgData);
      const pdfPage = pdfDoc.addPage([canvas.width, canvas.height]);
      pdfPage.drawImage(jpgImage, {x:0,y:0,width:canvas.width,height:canvas.height});
    }
    const newBytes = await pdfDoc.save();
    blob = new Blob([newBytes], {type:'application/pdf'});
    sizeKB = Math.round(blob.size/1024);
    progressBar.style.width = `${((i+1)/20)*100}%`;
    progressText.textContent = `⚙️ Quality: ${quality.toFixed(2)} — ${sizeKB} KB`;
    if(sizeKB>=minKB && sizeKB<=maxKB){ progressText.textContent=`🎯 Reached ${sizeKB} KB`; break; }
    if(sizeKB>maxKB) quality-=step; else quality+=step/2;
    quality = Math.max(0.05, Math.min(1, quality));
  }
  if(sizeKB>maxKB) progressText.textContent=`⚠️ Could not reach below ${maxKB} KB`;
  showResult(blob);
}

// ----------------- Image Compression -----------------
async function compressImage(file, sizeRange, maxWidth){
  const [minKB,maxKB] = sizeRange;
  let quality = 0.9, step = 0.05;

  // Convert file to dataURL
  const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = err => reject(err);
      reader.readAsDataURL(file);
  });

  // Load image
  const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = err => reject(err);
      image.src = dataUrl;
  });

  // Compression loop
  let blob, sizeKB;
  for(let i=0;i<20;i++){
      const canvas = document.createElement('canvas');
      const scale = Math.min(1,maxWidth/img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img,0,0,canvas.width,canvas.height);

      blob = await new Promise(res => canvas.toBlob(res,'image/jpeg',quality));
      sizeKB = Math.round(blob.size/1024);

      progressBar.style.width = `${((i+1)/20)*100}%`;
      progressText.textContent = `⚙️ Quality: ${quality.toFixed(2)} — ${sizeKB} KB`;

      if(sizeKB >= minKB && sizeKB <= maxKB){
          progressText.textContent = `🎯 Reached ${sizeKB} KB`;
          break;
      }

      if(sizeKB>maxKB) quality-=step;
      else quality+=step/2;
      quality = Math.max(0.05, Math.min(1,quality));
  }

  if(sizeKB>maxKB) progressText.textContent = `⚠️ Could not reach below ${maxKB} KB`;
  showResult(blob);
}
