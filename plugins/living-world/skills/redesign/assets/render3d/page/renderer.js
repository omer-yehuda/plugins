// Runs inside headless Chrome: ray-marches one job on the GPU and sends the WebP back.
import { compose, mirror } from './compose.js';

const gl = document.getElementById('c').getContext('webgl2', {
  antialias: false,
  preserveDrawingBuffer: true,
});

const VERTEX =
  '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';

const compile = (type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
};

const loadProgram = async (job) => {
  const read = async (name) => {
    const response = await fetch(`shaders/${name}.glsl`);
    if (!response.ok) throw new Error(`Missing shader ${name}.glsl`);
    return response.text();
  };
  const [common, shade, ...parts] = await Promise.all(
    ['kit/common', 'kit/shade', ...job.shader].map(read),
  );
  const defines = job.defines.map((d) => `#define ${d}`);
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  const fragment = [common, ...defines, ...parts, shade].join('\n');
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  return program;
};

const setUniforms = (program, job, frame) => {
  const at = (name) => gl.getUniformLocation(program, name);
  gl.uniform2f(at('uRes'), ...job.size);
  for (const key of ['P', 'Q', 'R']) gl.uniform4fv(at(`u${key}`), frame[key] ?? [0, 0, 0, 0]);
  gl.uniform3fv(at('uCam'), job.camera.cam);
  gl.uniform3fv(at('uTgt'), job.camera.tgt);
  gl.uniform1f(at('uFov'), job.camera.fov);
  gl.uniform1i(at('uN'), 5);
  gl.uniform3fv(at('uSun'), job.sun);
  return at('uJit');
};

// aa x aa jittered passes are summed in a float texture; tiles keep each draw short.
const accumulate = (jitter, { size: [w, h], aa, tile }) => {
  const probe = new Float32Array(4);
  gl.enable(gl.SCISSOR_TEST);
  for (let i = 0; i < aa * aa; i++) {
    gl.uniform2f(jitter, ((i % aa) + 0.5) / aa - 0.5, (Math.floor(i / aa) + 0.5) / aa - 0.5);
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        gl.scissor(x, y, tile, tile);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.flush();
        if (tile <= 512) gl.readPixels(x, y, 1, 1, gl.RGBA, gl.FLOAT, probe);
      }
    }
  }
  gl.disable(gl.SCISSOR_TEST);
};

// Averages the passes, flips rows (GL counts from the bottom) and turns coverage into alpha.
const resolve = ([w, h], aa) => {
  const sum = new Float32Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, sum);
  const image = new ImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = ((h - 1 - y) * w + x) * 4;
      const to = (y * w + x) * 4;
      const covered = sum[from + 3];
      if (covered <= 0) continue;
      for (let c = 0; c < 3; c++) image.data[to + c] = (sum[from + c] / covered) * 255;
      image.data[to + 3] = (covered / (aa * aa)) * 255;
    }
  }
  return image;
};

const renderFrame = (program, job, frame) => {
  const [w, h] = job.size;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  accumulate(setUniforms(program, job, frame), job);
  const image = resolve(job.size, job.aa);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteTexture(texture);
  gl.deleteFramebuffer(target);
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas;
};

// A job with columns becomes a film strip, one frame per cell.
const draw = (program, job) => {
  if (!job.cols) return renderFrame(program, job, job.frames[0]);
  const [w, h] = job.size;
  const strip = new OffscreenCanvas(w * job.cols, h * Math.ceil(job.frames.length / job.cols));
  const context = strip.getContext('2d');
  job.frames.forEach((frame, i) => {
    const cell = renderFrame(program, job, frame);
    context.drawImage(cell, (i % job.cols) * w, Math.floor(i / job.cols) * h);
  });
  return strip;
};

const gpuName = () => {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
};

const run = async () => {
  if (!gl?.getExtension('EXT_color_buffer_float') || !gl.getExtension('EXT_float_blend')) {
    throw new Error('This browser cannot draw WebGL2 float textures.');
  }
  const job = await (await fetch('job.json')).json();
  const layer = async (part) => renderFrame(await loadProgram(part), part, part.frame ?? {});
  const drawing = job.layers.length ? await compose(job, layer) : draw(await loadProgram(job), job);
  const canvas = job.flip ? mirror(drawing) : drawing;
  if (gl.isContextLost()) throw new Error('The GPU context was lost.');
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: job.quality });
  const saved = await fetch(`out/${job.fileName}`, { method: 'PUT', body: blob });
  if (!saved.ok) throw new Error(`Saving failed: ${saved.status}`);
  await fetch('done', { method: 'POST', body: JSON.stringify({ gpu: gpuName() }) });
};

run().catch((error) => fetch('error', { method: 'POST', body: String(error.message ?? error) }));
