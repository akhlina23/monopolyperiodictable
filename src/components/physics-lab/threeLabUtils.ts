import * as THREE from 'three';

/**
 * Detect software WebGL rasterizers (SwiftShader, llvmpipe, WARP) from the GPU renderer string
 * so we only scale rendering cost (DPR, AA, shadows, frame pacing) without changing scene content.
 */
export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Recursively dispose geometries and materials within a Three.js Object3D subtree.
 */
export function disposeObject3DTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

/**
 * Schedule the next software-WebGL animation frame only after the current GPU draw completes.
 */
export function scheduleSoftwareAfterDraw(
  renderer: THREE.WebGLRenderer,
  isDisposed: () => boolean,
  onFrameId: (id: number) => void,
  nextTick: () => void
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    if (isDisposed()) return;
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      onFrameId(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      onFrameId(window.setTimeout(nextTick, 80));
    }
  };
  onFrameId(window.setTimeout(poll, 5));
}
