import { ACESFilmicToneMapping, PMREMGenerator, SRGBColorSpace, WebGLRenderer } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { P } from '../art/palette';
import type { Prop } from '../core/props';
import { col } from './colors';
import { PropsView } from './props3d';

/**
 * A second, transparent canvas laid over the heads-up display, so the Blender models can
 * sit inside DOM panels: nodes in the parts tray, the guide, the stars. It draws nothing
 * and costs nothing on frames with no props.
 */
export class Overlay {
  readonly view = new PropsView();
  private readonly renderer: WebGLRenderer;
  private drawn = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
    // Fully transparent: only the props themselves cover the HUD.
    this.renderer.setClearColor(col(P.void), 0);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    const pmrem = new PMREMGenerator(this.renderer);
    this.view.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.view.scene.environmentIntensity = 0.55;
  }

  resize(w: number, h: number, dpr: number): void {
    this.renderer.setPixelRatio(Math.min(2, dpr));
    this.renderer.setSize(w, h, false);
    this.view.resize(w, h);
  }

  render(props: readonly Prop[], t: number, reduced: boolean): void {
    if (props.length === 0 && !this.drawn) return;
    this.view.sync(props, t, reduced);
    this.renderer.render(this.view.scene, this.view.camera);
    this.drawn = props.length > 0;
  }
}
