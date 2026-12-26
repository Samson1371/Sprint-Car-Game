import { Color, CubeCamera, LinearMipmapLinearFilter, Matrix4, MeshBasicMaterial, type Object3D, RedFormat, Scene, type Texture, type Vector3, WebGLCubeRenderTarget, type WebGLRenderer } from 'three'

/** For anything that has to know which lamps the driver can see past the car. */
export interface LampCoverUniforms {
  /** All round the driver's eye in the car's own axes: 1 where the way out is open, 0 where the car is in it. */
  uCover: { value: Texture }
  uToCar: { value: Matrix4 }
  /** 1 while the picture is from the driver's eye, 0 from anywhere else. */
  uFromEye: { value: number }
}

/**
 * lampSeen(head, right, up): the part of a lamp bank the driver can see. xyz is the middle of that part, w its share of
 * the bank, 0 to 1. `right` and `up` reach from the middle of the bank to its edges. For vertex shaders.
 */
export const LAMP_COVER = /* glsl */ `
  uniform samplerCube uCover; uniform mat4 uToCar; uniform float uFromEye;
  vec4 lampSeen(vec3 head, vec3 right, vec3 up) {
    if (uFromEye < 0.5) return vec4(head, 1.0);
    vec3 way = head - cameraPosition;
    // Read from a copy of the picture as coarse as the steps between the points, so nothing thin slips between them.
    float coarse = log2(max(1.0, 0.5 * length(right) / length(way) * 0.5 * float(textureSize(uCover, 0).x)));
    vec3 middle = vec3(0.0);
    float seen = 0.0;
    for (int x = -2; x <= 2; x++) for (int y = -1; y <= 1; y++) {
      vec3 at = right * float(x) * 0.5 + up * float(y);
      float open = textureLod(uCover, mat3(uToCar) * (way + at), coarse).r;
      middle += at * open;
      seen += open;
    }
    return vec4(head + middle / max(seen, 0.001), seen / 15.0);
  }`

/** Corners of the picture on each of its six sides. Fine enough for the window net. */
const SIZE = 256
/** They move with the driver's hands, and never come between the eye and a lamp. */
const LEFT_OUT = ['driver', 'steering_wheel']

/**
 * What the car hides from the driver. The eye and the cage are fixed to each other, so one picture of the car from the
 * eye holds for every drive.
 */
export class LampCover {
  readonly uniforms: LampCoverUniforms
  private readonly target = new WebGLCubeRenderTarget(SIZE, { format: RedFormat, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })

  constructor() {
    this.uniforms = { uCover: { value: this.target.texture }, uToCar: { value: new Matrix4() }, uFromEye: { value: 0 } }
  }

  /** Draws the picture. Again only after the graphics card has been lost. */
  draw(renderer: WebGLRenderer, car: Object3D, eye: Vector3): void {
    const scene = new Scene(), camera = new CubeCamera(0.02, 10, this.target), solid = new MeshBasicMaterial({ color: 0x000000, side: 2 })
    scene.background = new Color(0xffffff)
    scene.overrideMaterial = solid
    camera.position.copy(eye)
    const home = car.parent, position = car.position.clone(), rotation = car.quaternion.clone()
    const hidden = LEFT_OUT.map((name) => car.getObjectByName(name)).filter((part) => part !== undefined)
    for (const part of hidden) part.visible = false
    car.position.set(0, 0, 0)
    car.quaternion.identity()
    scene.add(car)
    camera.update(renderer, scene)
    for (const part of hidden) part.visible = true
    car.position.copy(position)
    car.quaternion.copy(rotation)
    if (home) home.add(car)
    else car.removeFromParent()
    car.updateMatrixWorld(true)
    solid.dispose()
  }

  /** Call for every picture: the car the eye is in, or null when the camera is outside. */
  from(car: Object3D | null): void {
    this.uniforms.uFromEye.value = car ? 1 : 0
    if (!car) return
    car.updateMatrixWorld()
    this.uniforms.uToCar.value.copy(car.matrixWorld).invert()
  }

  dispose(): void {
    this.target.dispose()
  }
}
