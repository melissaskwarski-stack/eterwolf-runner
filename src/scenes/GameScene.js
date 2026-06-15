import Phaser from 'phaser';
import { GAME, WORLD, PLAYER, HAZARD, BLOCK, GAP, DEATH, LEVEL, BG, AUDIO, INPUT } from '../config.js';

const BEST_KEY = 'eterwolf:desert-code-in-d:best';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  // ===========================================================================
  preload() {
    const f = { frameWidth: PLAYER.FRAME, frameHeight: PLAYER.FRAME };
    this.load.spritesheet('run', 'sprites/running.png', f);
    this.load.spritesheet('die', 'sprites/dead.png', f);
    this.load.spritesheet('victory', 'sprites/victory-dance.png', f);
    this.load.spritesheet('jumphi', 'sprites/jump-high.png', f); // jump (velocity-driven)
    this.load.image('platform', 'sprites/platform.png'); // tiling ground

    // Obstacle singles (clean, trimmed by the build step).
    for (const key of ['spike', 'spikes3', 'cactus-sm', 'cactus-tall', 'block', 'block3d']) {
      this.load.image(key, `sprites/${key}.png`);
    }

    // Backgrounds + level + song.
    for (let i = 0; i < BG.KEYS.length; i++) {
      this.load.image(BG.KEYS[i], `bg/background-${i + 1}.png`);
    }
    this.load.image(BG.FINALE, 'bg/background-5.png');
    this.load.json(LEVEL.KEY, LEVEL.URL);
    this.load.audio(AUDIO.SONG_KEY, AUDIO.SONG_URL);
  }

  // ===========================================================================
  create() {
    const level = this.cache.json.get(LEVEL.KEY);
    this.pps = level.pixelsPerSecond;
    this.duration = level.duration;
    this.grace = level.graceSeconds ?? 2;
    this.obstacles = level.obstacles.map((o) => ({ ...o })); // fresh copies
    this.assignVisuals();

    this.groundTop = GAME.HEIGHT - WORLD.GROUND_HEIGHT;

    this.isDead = false;
    this.won = false;
    this.started = false;
    this.elapsed = 0;
    this.curT = 0;
    this.lastT = 0;
    this.onBlock = false;
    this.lastJumpPressedAt = -Infinity;
    this.lastOnGroundAt = -Infinity;
    this._pose = null;
    this._airFrame = -1;
    this.offsetMs = INPUT.OFFSET_MS; // live-tweakable for touch latency

    // Attempt counter — increments every run (survives restarts via the registry,
    // resets on a full page reload).
    this.attempts = (this.registry.get('attempts') || 0) + 1;
    this.registry.set('attempts', this.attempts);

    this.makeAnims();
    this.createBackgrounds();

    // --- Ground (tiled gold-meander platform art) ---------------------------
    this.ground = this.add
      .tileSprite(0, this.groundTop, GAME.WIDTH, WORLD.GROUND_HEIGHT, 'platform')
      .setOrigin(0, 0)
      .setDepth(-5);

    this.floor = this.add.rectangle(
      GAME.WIDTH / 2,
      this.groundTop + WORLD.GROUND_HEIGHT / 2,
      GAME.WIDTH,
      WORLD.GROUND_HEIGHT
    );
    this.physics.add.existing(this.floor, true);

    // --- Player -------------------------------------------------------------
    this.player = this.physics.add.sprite(PLAYER.X, this.groundTop, 'run').setDepth(5);
    this.player.setOrigin(0.5, 1);
    this.player.setScale(PLAYER.SCALE);
    this.player.body.setCollideWorldBounds(true);
    this.player.body.setGravityY(PLAYER.GRAVITY_Y);
    this.player.body.setSize(PLAYER.BODY_W, PLAYER.BODY_H);
    this.player.body.setOffset(PLAYER.BODY_OFFSET_X, PLAYER.BODY_OFFSET_Y);
    this.player.play('run');
    this.physics.add.collider(this.player, this.floor);

    this.createObstacleObjects();

    // --- Input --------------------------------------------------------------
    this.input.on('pointerdown', this.onPress, this);
    this.jumpKeys = this.input.keyboard.addKeys('SPACE,UP,W');

    this.setupMusic();
    this.buildHud();
  }

  // ===========================================================================
  update(_time, delta) {
    if (this.won) return;
    if (this.isDead) return;

    this.elapsed += delta;

    // The song is the clock. Everything renders off music.seek (BRIEF §3).
    const t = this.music && this.music.isPlaying ? this.music.seek : 0;
    if (t > 0) this.started = true;
    this.curT = t;

    // Scroll ground + backgrounds in lockstep with the music.
    this.ground.tilePositionX = t * this.pps;
    this.scrollBackgrounds(t);

    // Position every obstacle from seek, and resolve collisions.
    this.onBlock = false;
    this.positionObstacles(t);
    if (this.isDead) return; // a collision may have killed us this frame

    // --- Jump (buffer + coyote) --------------------------------------------
    const grounded = this.player.body.onFloor() || this.onBlock;
    if (grounded) this.lastOnGroundAt = this.elapsed;

    if (
      Phaser.Input.Keyboard.JustDown(this.jumpKeys.SPACE) ||
      Phaser.Input.Keyboard.JustDown(this.jumpKeys.UP) ||
      Phaser.Input.Keyboard.JustDown(this.jumpKeys.W)
    ) {
      this.onPress();
    }

    const buffered = this.elapsed - this.lastJumpPressedAt <= PLAYER.JUMP_BUFFER_MS;
    const canCoyote = this.elapsed - this.lastOnGroundAt <= PLAYER.COYOTE_MS;
    if (buffered && canCoyote) this.doJump();

    this.updatePose();
    this.updateHud(t);

    // --- Win ----------------------------------------------------------------
    const songEnded = this.started && !this.music.isPlaying && this.lastT >= this.duration - 2;
    if (t >= this.duration - 0.25 || songEnded) this.win();
    this.lastT = Math.max(this.lastT, t);
  }

  // ===========================================================================
  // Decide each obstacle's texture/size once (stable across the per-frame
  // seek re-derivation and across restarts).
  assignVisuals() {
    const obs = this.obstacles;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o.type === 'spike') {
        const gapToNext = obs[i + 1] ? obs[i + 1].time - o.time : 99;
        // Wide triple only where there's comfortable spacing, so it stays fair.
        o.key = gapToNext > 1.4 && i % 6 === 5 ? 'spikes3' : HAZARD.SINGLE_KEYS[i % HAZARD.SINGLE_KEYS.length];
      } else if (o.type === 'block') {
        o.key = (o.height ?? 1) >= 2 ? 'block3d' : 'block';
      }
    }
  }

  createObstacleObjects() {
    const gt = this.groundTop;
    for (const o of this.obstacles) {
      if (o.type === 'gap') {
        o.dispW = GAP.UNIT_W * (o.width ?? 1);
        const pit = this.add
          .rectangle(0, gt, o.dispW, WORLD.GROUND_HEIGHT + 2, GAP.COLOR)
          .setOrigin(0.5, 0)
          .setDepth(-4)
          .setVisible(false);
        pit.setStrokeStyle(3, GAP.EDGE);
        o.go = pit;
      } else if (o.type === 'block') {
        const img = this.add.image(0, gt, o.key).setOrigin(0.5, 1).setDepth(0).setVisible(false);
        o.dispH = BLOCK.UNIT_H * (o.height ?? 1);
        img.setScale(o.dispH / img.height);
        if (img.displayWidth > BLOCK.MAX_W) img.scaleX = BLOCK.MAX_W / img.width;
        o.colW = Math.min(img.displayWidth, BLOCK.MAX_W) * (1 - BLOCK.INSET_SIDE * 2);
        o.go = img;
      } else {
        // death hazard
        const v = HAZARD.VARIANTS[o.key] ?? HAZARD.VARIANTS.spike;
        const img = this.add.image(0, gt, v.tex).setOrigin(0.5, 1).setDepth(0).setVisible(false);
        img.setScale(v.h / img.height);
        o.dispH = v.h;
        o.hitW = img.displayWidth * (1 - HAZARD.INSET_SIDE * 2);
        o.hitH = v.h * (1 - HAZARD.INSET_TOP);
        o.go = img;
      }
    }
  }

  // Re-derive every obstacle's x from the song time, then resolve collisions
  // for the ones near the player. Pure function of `t` → can never drift.
  positionObstacles(t) {
    const gt = this.groundTop;
    const tAdj = t - this.offsetMs / 1000; // +offset → obstacles arrive later
    const pb = this.player.body;

    for (const o of this.obstacles) {
      const x = PLAYER.X + (o.time - tAdj) * this.pps;
      const onScreen = x > -200 && x < GAME.WIDTH + 200;
      o.go.setVisible(onScreen);
      if (!onScreen) continue;
      o.go.x = x;

      if (Math.abs(x - PLAYER.X) > 260) continue; // only the player's neighbourhood

      if (o.type === 'gap') {
        const half = o.dispW / 2;
        const onMainGround = this.player.body.onFloor() && !this.onBlock;
        if (onMainGround && pb.right > x - half && pb.left < x + half) return this.die();
      } else if (o.type === 'block') {
        const half = o.colW / 2;
        const top = gt - o.dispH;
        const hOverlap = pb.right > x - half && pb.left < x + half;
        if (hOverlap) {
          if (pb.bottom <= top + BLOCK.LAND_TOL && pb.velocity.y >= 0) {
            // Land on / ride the top.
            this.player.y = top;
            pb.setVelocityY(0);
            this.onBlock = true;
            this.lastOnGroundAt = this.elapsed;
          } else if (pb.bottom > top + BLOCK.LAND_TOL) {
            return this.die(); // ran into the side
          }
        }
      } else {
        // death hazard — AABB overlap with inset hitbox
        const half = o.hitW / 2;
        const top = gt - o.hitH;
        if (pb.right > x - half && pb.left < x + half && pb.bottom > top) return this.die();
      }
    }
  }

  // ===========================================================================
  onPress() {
    if (this.won || this.isDead) {
      this.scene.restart();
      return;
    }
    this.lastJumpPressedAt = this.elapsed;
  }

  doJump() {
    this.player.body.setVelocityY(PLAYER.JUMP_VELOCITY);
    this.lastJumpPressedAt = -Infinity;
    this.lastOnGroundAt = -Infinity;
  }

  updatePose() {
    const onGround = this.player.body.onFloor() || this.onBlock;
    const vy = this.player.body.velocity.y;
    if (onGround) {
      if (this._pose !== 'run') {
        this._pose = 'run';
        this._airFrame = -1;
        this.player.play('run', true);
      }
      return;
    }
    // Airborne: drive the jump-high frames from vertical velocity so the pose
    // tracks the arc (launch → rise → apex → drop → land-ready).
    let fr;
    if (vy < -500) fr = 3; // launching up
    else if (vy < -150) fr = 4; // rising
    else if (vy < 150) fr = 5; // apex
    else if (vy < 500) fr = 6; // starting to drop
    else fr = 7; // dropping to land
    if (this._pose !== 'air' || this._airFrame !== fr) {
      this._pose = 'air';
      this._airFrame = fr;
      this.player.anims.stop();
      this.player.setTexture('jumphi', fr);
    }
  }

  // ===========================================================================
  die() {
    if (this.isDead || this.won) return;
    this.isDead = true;
    this.recordBest(this.curT / this.duration);

    this.physics.pause();
    this.player.setTexture('run'); // restore spritesheet so 'die' can play
    this.player.play('die');
    this.cameras.main.shake(180, 0.012);
    this.cameras.main.flash(120, 196, 66, 22);
    if (this.music && this.music.isPlaying) this.music.stop();

    const pct = Math.floor((this.curT / this.duration) * 100);
    this.flashText(`${pct}%`);

    this.time.delayedCall(DEATH.RESTART_MS, () => this.scene.restart());
  }

  win() {
    if (this.won || this.isDead) return;
    this.won = true;
    this.recordBest(1);
    if (this.music && this.music.isPlaying) this.music.stop();
    this.physics.pause();

    for (const o of this.obstacles) o.go.setVisible(false);
    this.bgFinale.setAlpha(1);
    this.hint?.setVisible(false);

    // Eterwolf dances centre-stage.
    this.player.body.setAllowGravity(false);
    this.player.setVelocity(0, 0);
    this.player.setPosition(GAME.WIDTH / 2, GAME.HEIGHT / 2 + 50);
    this.player.setScale(PLAYER.SCALE * 1.4);
    this.player.play('victory');

    const best = Math.round(this.getBest() * 100);
    this.add.rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, GAME.WIDTH, GAME.HEIGHT, 0x1a0d05, 0.35).setDepth(40);
    this.bigText(GAME.HEIGHT / 2 - 120, 'LEVEL COMPLETE', 40, '#ffe9b0');
    this.bigText(GAME.HEIGHT / 2 - 76, 'Desert Code (In D)', 18, '#f0c074');
    this.bigText(GAME.HEIGHT / 2 + 110, '100% — BEST ' + best + '%', 22, '#ffffff');
    this.bigText(GAME.HEIGHT / 2 + 150, 'TAP TO PLAY AGAIN', 18, '#ffe9b0');
  }

  // ===========================================================================
  getBest() {
    const v = parseFloat(localStorage.getItem(BEST_KEY) ?? '0');
    return Number.isFinite(v) ? v : 0;
  }

  recordBest(frac) {
    const best = Math.max(this.getBest(), Phaser.Math.Clamp(frac, 0, 1));
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {
      /* private mode — ignore */
    }
    this.bestText?.setText(`BEST ${Math.round(best * 100)}%`);
  }

  // ===========================================================================
  buildHud() {
    // Progress bar (doubles as the song timeline — BRIEF §2).
    this.add.rectangle(0, 0, GAME.WIDTH, 8, 0x000000, 0.35).setOrigin(0, 0).setScrollFactor(0).setDepth(100);
    this.progressFill = this.add
      .rectangle(0, 0, 0, 8, 0xffe9b0, 0.95)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(101);

    const style = { fontFamily: 'monospace', color: '#fff5e0' };
    this.pctText = this.add
      .text(GAME.WIDTH - 12, 16, '0%', { ...style, fontSize: '20px' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(101);
    this.attemptText = this.add
      .text(12, 14, `ATTEMPT ${this.attempts}`, { ...style, fontSize: '16px' })
      .setScrollFactor(0)
      .setDepth(101);
    this.bestText = this.add
      .text(12, 34, `BEST ${Math.round(this.getBest() * 100)}%`, { ...style, fontSize: '14px', color: '#f0c074' })
      .setScrollFactor(0)
      .setDepth(101);

    this.hint = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 70, 'TAP / SPACE — jump', {
        ...style,
        fontSize: '22px',
      })
      .setOrigin(0.5)
      .setDepth(101);
    this.tweens.add({ targets: this.hint, alpha: 0, delay: 2600, duration: 700 });
  }

  updateHud(t) {
    const pct = Phaser.Math.Clamp(t / this.duration, 0, 1);
    this.progressFill.width = GAME.WIDTH * pct;
    this.pctText.setText(`${Math.floor(pct * 100)}%`);
  }

  flashText(msg) {
    const t = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 40, msg, {
        fontFamily: 'monospace',
        fontSize: '48px',
        color: '#ffe9b0',
      })
      .setOrigin(0.5)
      .setDepth(120);
    this.tweens.add({ targets: t, scale: 1.3, alpha: 0, duration: DEATH.RESTART_MS });
  }

  bigText(y, msg, size, color) {
    return this.add
      .text(GAME.WIDTH / 2, y, msg, { fontFamily: 'monospace', fontSize: `${size}px`, color })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(45);
  }

  // ===========================================================================
  createBackgrounds() {
    this.bgImgs = [];
    this.bgOffsets = [];
    let cum = 0;
    for (const key of BG.KEYS) {
      const img = this.add.image(0, 0, key).setOrigin(0, 0).setDepth(-20);
      img.setScale(GAME.HEIGHT / img.height);
      this.bgImgs.push(img);
      this.bgOffsets.push(cum);
      cum += img.displayWidth;
    }
    this.bgTotal = cum;

    this.bgFinale = this.add.image(0, 0, BG.FINALE).setOrigin(0, 0).setDepth(-15).setAlpha(0);
    this.bgFinale.setScale(GAME.HEIGHT / this.bgFinale.height);
    if (this.bgFinale.displayWidth < GAME.WIDTH) this.bgFinale.scaleX = GAME.WIDTH / this.bgFinale.width;
  }

  scrollBackgrounds(t) {
    const scroll = t * this.pps * BG.SCROLL_FACTOR;
    const off = ((scroll % this.bgTotal) + this.bgTotal) % this.bgTotal;
    for (let i = 0; i < this.bgImgs.length; i++) {
      let x = this.bgOffsets[i] - off;
      if (x + this.bgImgs[i].displayWidth < 0) x += this.bgTotal; // wrap to the right
      this.bgImgs[i].x = x;
    }
    if (t >= BG.OUTRO_START) {
      const a = Phaser.Math.Clamp((t - BG.OUTRO_START) / (this.duration - BG.OUTRO_START), 0, 1);
      this.bgFinale.setAlpha(a);
    }
  }

  // ===========================================================================
  makeAnims() {
    const mk = (key, sheet, frameRate, repeat) => {
      if (this.anims.exists(key)) return;
      this.anims.create({ key, frames: this.anims.generateFrameNumbers(sheet), frameRate, repeat });
    };
    mk('run', 'run', 14, -1);
    mk('die', 'die', 12, 0);
    mk('victory', 'victory', 10, -1);
  }

  setupMusic() {
    this.music = this.registry.get('music');
    if (!this.music) {
      this.music = this.sound.add(AUDIO.SONG_KEY, { loop: false, volume: AUDIO.VOLUME });
      this.registry.set('music', this.music);
    }
    this.music.stop();

    const start = () => {
      if (this.music && !this.music.isPlaying && !this.isDead && !this.won) this.music.play();
    };
    if (this.sound.locked) {
      this.sound.once(Phaser.Sound.Events.UNLOCKED, start);
    } else {
      start();
    }
  }
}
