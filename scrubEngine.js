// scrubEngine.js — Manages the mouth-zoom image sequence scrubbing
//
// Actual frames: assets/images/frame_000_delay-0.041s.jpg
//                              …
//                assets/images/frame_151_delay-0.041s.jpg
// Total: 152 frames, 0-indexed (000 → 151)

export class ScrubEngine {
    /**
     * @param {object}   opts
     * @param {THREE.ShaderMaterial} opts.material      – shader material to update
     * @param {number}   opts.totalFrames               – 152
     * @param {Function} opts.onProgress                – (ratio 0–1) => void
     * @param {Function} opts.onFirstFrame              – () => void
     * @param {Function} opts.onReady                   – () => void
     */
    constructor(opts) {
        this.material = opts.material;
        this.totalFrames = opts.totalFrames ?? 152;
        this.onProgress = opts.onProgress ?? (() => { });
        this.onFirstFrame = opts.onFirstFrame ?? (() => { });
        this.onReady = opts.onReady ?? (() => { });

        this._textures = [];   // THREE.Texture[]
        this._loaded = 0;
        this._currentIndex = 0;
        this._ready = false;
        this._firstFrameFired = false;

        this._loader = new THREE.TextureLoader();
    }

    // ── Build the exact filename for a 0-based frame index ────────────────────
    // Pattern: assets/images/frame_000_delay-0.041s.jpg
    _framePath(index) {
        const padded = String(index).padStart(3, '0');
        return `assets/images/frame_${padded}_delay-0.041s.jpg`;
    }

    // ── Load a single frame by 0-based index ──────────────────────────────────
    _loadFrame(index, callback) {
        const path = this._framePath(index);

        this._loader.load(
            path,
            (texture) => {
                texture.generateMipmaps = false;
                texture.minFilter = THREE.LinearFilter;
                texture.magFilter = THREE.LinearFilter;
                this._textures[index] = texture;
                this._loaded++;

                this.onProgress(this._loaded / this.totalFrames);

                if (this._loaded === this.totalFrames) {
                    this._ready = true;
                    this.onReady();
                }

                if (callback) callback(texture);
            },
            undefined,
            () => {
                // Frame missing — don't stall the loader
                console.warn(`[ScrubEngine] Frame not found: ${path}`);
                this._loaded++;
                this.onProgress(this._loaded / this.totalFrames);
                if (this._loaded === this.totalFrames) {
                    this._ready = true;
                    this.onReady();
                }
            }
        );
    }

    // ── Preload all frames in small chunks to avoid bandwidth storms ───────────
    preload() {
        this._textures = new Array(this.totalFrames).fill(null);

        // Load frame 0 immediately so the canvas shows something right away
        this._loadFrame(0, (tex) => {
            this._applyTexture(0, tex);
        });

        // Load the rest in chunks of 8, yielding each chunk to the event loop
        const CHUNK = 8;
        let nextIndex = 1;

        const loadChunk = () => {
            for (let c = 0; c < CHUNK && nextIndex < this.totalFrames; c++, nextIndex++) {
                this._loadFrame(nextIndex);
            }
            if (nextIndex < this.totalFrames) {
                requestAnimationFrame(loadChunk);
            }
        };
        requestAnimationFrame(loadChunk);

        return this;
    }

    // ── Apply a texture to the shader material ─────────────────────────────────
    _applyTexture(index, tex) {
        if (!tex) return;
        this.material.uniforms.uTexture.value = tex;
        this.material.uniforms.uImageResolution.value.set(
            tex.image.naturalWidth || tex.image.width,
            tex.image.naturalHeight || tex.image.height
        );
        this.material.needsUpdate = true;

        // Fire onFirstFrame exactly once — after the very first frame is painted
        if (!this._firstFrameFired) {
            this._firstFrameFired = true;
            // Defer one rAF so Three.js has rendered the frame visibly
            requestAnimationFrame(() => this.onFirstFrame());
        }
    }

    // ── Called on every scroll tick (progress 0 → 1) ──────────────────────────
    update(progress) {
        // Allow partial playback even before all frames are loaded
        if (this._loaded < 1) return;

        const clamped = Math.max(0, Math.min(1, progress));
        const maxFrame = Math.min(this._loaded - 1, this.totalFrames - 1);
        const idx = Math.round(clamped * maxFrame);

        if (idx === this._currentIndex) return;
        this._currentIndex = idx;

        const tex = this._textures[idx];
        if (tex) this._applyTexture(idx, tex);
    }

    get currentFrame() { return this._currentIndex; }
    get isReady() { return this._ready; }

    // ── Free GPU memory on teardown ───────────────────────────────────────────
    dispose() {
        this._textures.forEach(t => t && t.dispose());
        this._textures = [];
    }
}
