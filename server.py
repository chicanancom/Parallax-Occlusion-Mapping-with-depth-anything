import io
import os
import torch
import numpy as np
from PIL import Image
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from depth_anything_v2.dpt import DepthAnythingV2

app = FastAPI(title="Depth Anything V2 Full-Stack")

# Enable CORS (optional since we're serving from the same origin now)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DEVICE = 'cuda' if torch.cuda.is_available() else 'mps' if torch.backends.mps.is_available() else 'cpu'
print(f"--- Đang chạy trên thiết bị: {DEVICE.upper()} ---")
MODEL_CONFIGS = {
    'vitl': {'encoder': 'vitl', 'features': 256, 'out_channels': [256, 512, 1024, 1024]}
}

ENCODER = 'vitl'
MODEL = DepthAnythingV2(**MODEL_CONFIGS[ENCODER])
MODEL.load_state_dict(torch.load(f'checkpoints/depth_anything_v2_{ENCODER}.pth', map_location="cpu"))
MODEL = MODEL.to(DEVICE).eval()

@app.post("/process")
async def process_image(file: UploadFile = File(...)):
    contents = await file.read()
    image = Image.open(io.BytesIO(contents)).convert('RGB')
    
    # Infer depth (expects BGR)
    image_bgr = np.array(image)[:, :, ::-1]
    with torch.no_grad():
        depth = MODEL.infer_image(image_bgr)

    # Normalize
    depth_range = depth.max() - depth.min()
    depth_norm = (depth - depth.min()) / depth_range * 255.0 if depth_range > 0 else depth * 0
    
    # Output PNG
    depth_img = Image.fromarray(depth_norm.astype(np.uint8))
    img_io = io.BytesIO()
    depth_img.save(img_io, format='PNG')
    img_io.seek(0)
    
    return StreamingResponse(img_io, media_type="image/png")

# Serve Frontend
DIST_DIR = os.path.join(os.getcwd(), "web-pom", "dist")
if os.path.exists(DIST_DIR):
    app.mount("/", StaticFiles(directory=DIST_DIR, html=True), name="static")
else:
    print(f"Warning: {DIST_DIR} not found. Run 'npm run build' first.")

@app.get("/")
async def index():
    return FileResponse(os.path.join(DIST_DIR, "index.html"))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
