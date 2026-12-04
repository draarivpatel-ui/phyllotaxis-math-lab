import { triangleNormal } from './geometry.js';

function writeFloat32LE(view, offset, value) {
  view.setFloat32(offset, value, true);
}

export function createBinarySTL(mesh, name = 'phyllotaxis-relief') {
  const triangleCount = mesh.triangles.length;
  const byteLength = 84 + triangleCount * 50;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);
  const header = `binary STL ${name}`.slice(0, 79);
  for (let i = 0; i < header.length; i += 1) view.setUint8(i, header.charCodeAt(i));
  view.setUint32(80, triangleCount, true);

  let offset = 84;
  for (const triangle of mesh.triangles) {
    const a = mesh.vertices[triangle[0]];
    const b = mesh.vertices[triangle[1]];
    const c = mesh.vertices[triangle[2]];
    const normal = triangleNormal(a, b, c);
    for (const value of normal) {
      writeFloat32LE(view, offset, value);
      offset += 4;
    }
    for (const vertex of [a, b, c]) {
      for (const value of vertex) {
        writeFloat32LE(view, offset, value);
        offset += 4;
      }
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return buffer;
}

export function parseBinarySTL(buffer) {
  const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 84) throw new Error('binary STL is shorter than the 84-byte header');
  const triangleCount = view.getUint32(80, true);
  const expectedLength = 84 + triangleCount * 50;
  if (bytes.byteLength !== expectedLength) {
    throw new Error(`binary STL length mismatch: expected ${expectedLength}, got ${bytes.byteLength}`);
  }
  const triangles = [];
  let offset = 84;
  for (let index = 0; index < triangleCount; index += 1) {
    const normal = [];
    const vertices = [];
    for (let i = 0; i < 3; i += 1) {
      normal.push(view.getFloat32(offset, true));
      offset += 4;
    }
    for (let vertex = 0; vertex < 3; vertex += 1) {
      const coordinates = [];
      for (let axis = 0; axis < 3; axis += 1) {
        coordinates.push(view.getFloat32(offset, true));
        offset += 4;
      }
      vertices.push(coordinates);
    }
    const attributeByteCount = view.getUint16(offset, true);
    offset += 2;
    triangles.push({ normal, vertices, attributeByteCount });
  }
  return { triangleCount, triangles, byteLength: bytes.byteLength };
}

export function validateBinarySTL(buffer, expectedTriangleCount = null) {
  try {
    const parsed = parseBinarySTL(buffer);
    return {
      valid: expectedTriangleCount === null || parsed.triangleCount === expectedTriangleCount,
      ...parsed,
    };
  } catch (error) {
    return { valid: false, error: error.message, triangleCount: 0, triangles: [], byteLength: 0 };
  }
}
