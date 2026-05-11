# Depth Anything V2 - 3D Parallax Occlusion Viewer

A high-performance, real-time 3D visualization tool that transforms 2D images into immersive 3D scenes using **Depth Anything V2** and **Parallax Occlusion Mapping (POM)**.

![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)
![Python](https://img.shields.io/badge/python-3.9+-blue.svg)
![WebGL](https://img.shields.io/badge/WebGL-Three.js-orange.svg)

## Overview

This project provides a full-stack solution to visualize depth maps in a truly 3D space. It uses the state-of-the-art **Depth Anything V2** model to generate high-quality depth maps and renders them using a custom WebGL shader that implements:
- **Vertex Displacement**: Actual 3D mesh deformation with 65k+ vertices.
- **Parallax Occlusion Mapping (POM)**: Micro-detail simulation for realistic depth.
- **Silhouette Clipping**: Clean edges even at extreme viewing angles.

## Model Information

This implementation specifically utilizes the **ViT-L (Large)** encoder of Depth Anything V2, providing an excellent balance between precision and inference speed.

- **Model**: `depth_anything_v2_vitl.pth`
- **Source**: [Depth Anything V2 Official Repository](https://github.com/DepthAnything/Depth-Anything-V2)
- **Paper**: [Depth Anything V2: Monocular Depth Estimation with Large-Scale Data](https://arxiv.org/abs/2406.09414)

## Features

- **Instant 3D Generation**: Upload any image and watch it pop out in 3D.
- **Real-time Controls**: Adjust depth scale, lighting, and tiling on the fly.
- **GPU Accelerated**: Fully supports CUDA for lightning-fast inference.
- **Standalone Web App**: Integrated FastAPI backend and Three.js frontend.

## Getting Started

### Prerequisites
- Python 3.9+
- NVIDIA GPU with CUDA (Recommended)

### Installation
1. Clone this repository.
2. Setup environment:
   ```bash
   python -m venv venv
   .\venv\Scripts\activate
   pip install -r requirements.txt
   ```
3. Ensure the model checkpoint is in `checkpoints/depth_anything_v2_vitl.pth`.

### Running the App
Start the integrated server:
```bash
python server.py
```
Access the viewer at: `http://localhost:8000`

## Attribution

This project is built upon the incredible work of the **Depth Anything V2** team. 

```bibtex
@article{depth_anything_v2,
  title={Depth Anything V2: Monocular Depth Estimation with Large-Scale Data},
  author={Yang, Lihe and Kang, Bingyi and Huang, Zilong and Xu, Xiaogang and Feng, Jiashi and Zhao, Hengshuang},
  journal={arXiv preprint arXiv:2406.09414},
  year={2024}
}
```

Special thanks to the open-source community for the foundational models and tools used in this project.

---
Developed by [Antigravity](https://github.com/chicanancom) (AI Coding Assistant)
