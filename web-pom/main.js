import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import GUI from 'lil-gui'

// --- SHADERS ---

const vertexShader = `
attribute vec4 tangent;
varying vec2 vUv;
varying vec3 vViewDir;
varying vec3 vLightDir;
varying float vDepth;

uniform vec3 lightPosition;
uniform sampler2D depthMap;
uniform float depthScale;

void main() {
    vUv = uv;
    
    // Sample depth for vertex displacement
    float depthValue = texture2D(depthMap, uv).r;
    vDepth = depthValue;
    
    // Displace vertex along normal (Z axis for a flat plane)
    vec3 displacedPosition = position;
    displacedPosition.z += depthValue * depthScale * 2.0;

    // Calculate TBN in world space
    vec3 T = normalize(mat3(modelMatrix) * tangent.xyz);
    vec3 N = normalize(mat3(modelMatrix) * normal);
    vec3 B = cross(N, T);
    mat3 TBN = transpose(mat3(T, B, N));

    vec3 worldPos = (modelMatrix * vec4(displacedPosition, 1.0)).xyz;
    vec3 worldViewDir = normalize(cameraPosition - worldPos);
    vec3 worldLightDir = normalize(lightPosition - worldPos);

    vViewDir = TBN * worldViewDir;
    vLightDir = TBN * worldLightDir;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displacedPosition, 1.0);
}
`;

const fragmentShader = `
varying vec2 vUv;
varying vec3 vViewDir;
varying vec3 vLightDir;
varying float vDepth;

uniform sampler2D diffuseMap;
uniform sampler2D depthMap;

uniform float depthScale;
uniform float numLayers;
uniform vec2 uvTiling;

vec2 parallaxMapping(vec2 uv, vec3 viewDir) {
    float layers = mix(numLayers * 2.0, numLayers, abs(dot(vec3(0.0, 0.0, 1.0), viewDir)));
    float layerDepth = 1.0 / layers;
    float currentLayerDepth = 0.0;
    
    // In displacement mode, POM handles micro-details
    vec2 p = viewDir.xy * (depthScale * 0.2); 
    vec2 deltaUv = p / layers;
    
    vec2 currentUv = uv;
    float currentDepthMapValue = 1.0 - texture2D(depthMap, currentUv).r;
    
    for(int i = 0; i < 64; i++) {
        if(currentLayerDepth >= currentDepthMapValue || i >= int(layers)) break;
        currentUv -= deltaUv;
        currentDepthMapValue = 1.0 - texture2D(depthMap, currentUv).r;
        currentLayerDepth += layerDepth;
    }
    
    vec2 prevUv = currentUv + deltaUv;
    float afterDepth = currentDepthMapValue - currentLayerDepth;
    float beforeDepth = (1.0 - texture2D(depthMap, prevUv).r) - (currentLayerDepth - layerDepth);
    
    float weight = afterDepth / (afterDepth - beforeDepth);
    return mix(currentUv, prevUv, weight);
}

void main() {
    vec3 viewDir = normalize(vViewDir);
    vec2 pUv = parallaxMapping(vUv * uvTiling, viewDir);
    
    vec3 color = texture2D(diffuseMap, pUv).rgb;
    
    vec3 lightDir = normalize(vLightDir);
    vec3 normal = vec3(0.0, 0.0, 1.0); 
    
    float diff = max(dot(normal, lightDir), 0.4);
    
    gl_FragColor = vec4(color * diff, 1.0);
}
`;

// --- APP LOGIC ---

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({
    canvas: document.querySelector('#canvas'),
    antialias: true
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const controls = new OrbitControls(camera, renderer.domElement);
camera.position.set(0, 1, 2);

// Default Textures
function createCheckerboard() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#222';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#444';
    for(let i=0; i<8; i++) {
        for(let j=0; j<8; j++) {
            if((i+j)%2 === 0) ctx.fillRect(i*64, j*64, 64, 64);
        }
    }
    return new THREE.CanvasTexture(canvas);
}

const defaultColor = createCheckerboard();
const defaultDepth = createCheckerboard();

const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    uniforms: {
        diffuseMap: { value: defaultColor },
        depthMap: { value: defaultDepth },
        depthScale: { value: 0.2 },
        numLayers: { value: 32.0 },
        uvTiling: { value: new THREE.Vector2(1, 1) },
        lightPosition: { value: new THREE.Vector3(2, 2, 2) },
        cameraPosition: { value: camera.position }
    }
});

const geometry = new THREE.PlaneGeometry(2, 2, 256, 256); // High resolution for displacement
geometry.computeTangents();
const mesh = new THREE.Mesh(geometry, material);
mesh.rotation.x = -Math.PI / 2.5; // Tilt for better perspective
scene.add(mesh);

// GUI
const gui = new GUI();
const params = {
    depthScale: 0.1,
    numLayers: 32,
    tiling: 1,
    lightX: 2,
    lightY: 2,
    lightZ: 2
};

gui.add(params, 'depthScale', 0, 0.5).onChange(v => material.uniforms.depthScale.value = v);
gui.add(params, 'numLayers', 8, 128, 1).onChange(v => material.uniforms.numLayers.value = v);
gui.add(params, 'tiling', 1, 5).onChange(v => material.uniforms.uvTiling.value.set(v, v));

const lightFolder = gui.addFolder('Light');
lightFolder.add(params, 'lightX', -5, 5).onChange(v => material.uniforms.lightPosition.value.x = v);
lightFolder.add(params, 'lightY', -5, 5).onChange(v => material.uniforms.lightPosition.value.y = v);
lightFolder.add(params, 'lightZ', 0, 5).onChange(v => material.uniforms.lightPosition.value.z = v);

// Handle File Drops
function setupDrop(id, uniformName) {
    const el = document.getElementById(id);
    el.addEventListener('dragover', (e) => {
        e.preventDefault();
        el.classList.add('dragover');
    });
    el.addEventListener('dragleave', () => el.classList.remove('dragover'));
    el.addEventListener('drop', (e) => {
        e.preventDefault();
        el.classList.remove('dragover');
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const tex = new THREE.Texture(img);
                    tex.needsUpdate = true;
                    material.uniforms[uniformName].value = tex;
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        }
    });
}

setupDrop('image-drop', 'diffuseMap');
setupDrop('depth-drop', 'depthMap');

// Handle API Processing
const processBtn = document.getElementById('process-btn');
const fileInput = document.getElementById('file-input');
const loading = document.getElementById('loading');

processBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Show loading
    loading.classList.remove('hidden');
    processBtn.classList.add('hidden');

    try {
        console.log('Sending file to backend...');
        
        // 1. Load original image as diffuse map
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                console.log('Diffuse image loaded');
                const tex = new THREE.Texture(img);
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                tex.needsUpdate = true;
                material.uniforms.diffuseMap.value = tex;
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);

        // 2. Send to backend for depth map
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/process', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Server error: ${errorText}`);
        }

        const blob = await response.blob();
        console.log('Depth map received, size:', blob.size);
        
        const depthUrl = URL.createObjectURL(blob);
        const depthImg = new Image();
        depthImg.onload = () => {
            console.log('Depth image loaded into texture');
            const tex = new THREE.Texture(depthImg);
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            tex.needsUpdate = true;
            material.uniforms.depthMap.value = tex;
            
            // Auto-adjust depth scale if it was too low
            if (params.depthScale < 0.05) {
                params.depthScale = 0.15;
                gui.controllers.find(c => c._name === 'depthScale').updateDisplay();
                material.uniforms.depthScale.value = 0.15;
            }

            URL.revokeObjectURL(depthUrl);
        };
        depthImg.src = depthUrl;

    } catch (err) {
        console.error('Processing error:', err);
        alert(`Error: ${err.message}. Check browser console and server logs.`);
    } finally {
        loading.classList.add('hidden');
        processBtn.classList.remove('hidden');
    }
});

// Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animate
function animate() {
    requestAnimationFrame(animate);
    material.uniforms.cameraPosition.value.copy(camera.position);
    renderer.render(scene, camera);
}

animate();
