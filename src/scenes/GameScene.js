import Phaser from 'phaser';
import { GAME, WORLD, PLAYER, HAZARD, BLOCK, GAP, CLIMAX, DEATH, LEVEL, BG, AUDIO, INPUT, DEBUG } from '../config.js';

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
    this.load.spritesheet('jumphi', 'sprites/jump-high.png', f);

    // Ground tile + climax platform tops (same texture).
    this.load.image('platblock', 'sprites/platblock.png');
    // Elevated platform pillars (stair art) + obstacles.
    for (const key of [
      'platmed', 'platlarge',
      'spike', 'spikes3', 'cactus-sm', 'cactus-tall', 'spikes-cluster', 'pink-spike', 'block',
    ]) {
      this.load.image(key, `sprites/${key}.png`);
    }

    for (const key of BG.KEYS) this.load.image(key, `bg/background-${key.slice(2)}.png`);
    this.load.image(BG.FINALE, 'bg/background-5.png');
    this.load.json(LEVEL.KEY, LEVEL.URL);
    // NOTE: the song is intentionally NOT loaded here — it's fetched in the
    // background (setupMusic) so the game renders immediately and never blocks
    // on a slow/locked audio decode.
  }

  // ===========================================================================
  create() {
    const level = this.cache.json.get(LEVEL.KEY);
    this.pps = level.pixelsPerSecond;
    this.duration = level.duration;
    this.bpm = level.bpm || 130.8;
    this.obstacles = level.obstacles.map((o) => ({ ...o }));
    this.assignVisuals();
    this.firstObstacleT = Math.min(...this.obstacles.map((o) => o.time));

    this.groundTop = GAME.HEIGHT - WORLD.GROUND_HEIGHT;

    this.isDead = false;
    this.won = false;
    this.started = false;
    this.elapsed = 0;
    this.curT = 0;
    this.lastT = 0;
    this.onBlock = false;
    this._climaxDone = false;
    this._clockBase = null;
    this.lastJumpPressedAt = -Infinity;
    this.lastOnGroundAt = -Infinity;
    this._pose = null;
    this._airFrame = -1;
    this.offsetMs = INPUT.OFFSET_MS;

    this.attempts = (this.registry.get('attempts') || 0) + 1;
    this.registry.set('attempts', this.attempts);

    this.makeAnims();
    this.createBackgrounds();

    // --- Ground (tiled platform-one-block art) ------------------------------
    this.ground = this.add
      .tileSprite(0, this.groundTop, GAME.WIDTH, WORLD.GROUND_HEIGHT, 'platblock')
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
    this.input.keyboard.on('keydown-D', () => {
      this.debugOn = !this.debugOn;
      this.debugText.setVisible(this.debugOn);
    });

    this.setupMusic();
    this.buildHud();
  }

  // ===========================================================================
  update(_time, delta) {
    if (this.won || this.isDead) return;

    this.elapsed += delta;

    // The song is the clock (music.seek). But if audio is locked/muted/failed
    // (common on phones until you tap), fall back to game time once the run has
    // started — so the level always plays and never freezes waiting on audio.
    const playing = this.music && this.music.isPlaying;
    let t;
    if (playing) {
      t = this.music.seek;
      this.started = true;
      this._clockBase = null;
    } else if (this.started) {
      if (this._clockBase == null) this._clockBase = this.elapsed - this.curT * 1000;
      t = (this.elapsed - this._clockBase) / 1000;
    } else {
      t = 0;
    }
    this.curT = t;

    this.ground.tilePositionX = t * this.pps;
    this.scrollBackgrounds(t);

    this.onBlock = false;
    this.positionObstacles(t);
    if (this.isDead) return;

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

    // Intro countdown to the first obstacle.
    if (this.started && t < this.firstObstacleT) {
      const left = Math.max(0, Math.ceil(this.firstObstacleT - t));
      this.readyText.setText(left <= 3 ? `GET READY  ${left}` : 'GET READY…');
    } else if (this.readyText.text) {
      this.readyText.setText('');
    }

    // Climax cleared — survived past the 3-platform hop → celebrate.
    if (!this._climaxDone && this.started && t >= CLIMAX.REWARD_AT && this.lastT >= CLIMAX.END - 0.4) {
      this._climaxDone = true;
      this.cameras.main.shake(170, 0.007);
      this.cameras.main.flash(180, 255, 120, 210); // pink burst
      this.popText('NICE!', '#ff7bd6');
    }

    if (this.debugOn) {
      const beat = t / (60 / this.bpm);
      this.debugText.setText(`seek ${t.toFixed(2)}s  beat ${beat.toFixed(2)}  ${playing ? '♪' : '—'}`);
    }

    const songEnded = this.started && !playing && this.lastT >= this.duration - 2;
    if (t >= this.duration - 0.25 || songEnded) this.win();
    this.lastT = Math.max(this.lastT, t);
  }

  // ===========================================================================
  assignVisuals() {
    const obs = this.obstacles;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o.type !== 'spike') continue;
      const gapToNext = obs[i + 1] ? obs[i + 1].time - o.time : 99;
      if (gapToNext > 1.4 && i % 6 === 5) o.key = i % 2 ? 'spikes3' : 'cluster';
      else o.key = HAZARD.SINGLE_KEYS[i % HAZARD.SINGLE_KEYS.length];
    }
  }

  // Art for a block/platform by height + label.
  blockArt(o) {
    if (o.label && o.label.startsWith('beat-platform')) return 'platblock';
    const h = o.height ?? 1;
    if (h >= 3) return 'platlarge';
    if (h === 2) return 'platmed';
    return 'block';
  }

  createObstacleObjects() {
    const gt = this.groundTop;
    for (const o of this.obstacles) {
      if (o.type === 'gap') {
        o.dispW = GAP.UNIT_W * (o.width ?? 1);
        const pit = this.add.rectangle(0, 0, o.dispW, WORLD.GROUND_HEIGHT + 2, GAP.COLOR).setOrigin(0.5, 0);
        pit.setStrokeStyle(3, GAP.EDGE);
        const isClimax = o.label && o.label.startsWith('beat-gap');
        if (isClimax) {
          // pink-spike hazard sitting in the pit — "you fell" punish.
          const hz = this.add.image(0, WORLD.GROUND_HEIGHT, 'pink-spike').setOrigin(0.5, 1);
          hz.setScale((o.dispW * 0.85) / hz.width);
          o.go = this.add.container(0, gt, [pit, hz]).setDepth(-4).setVisible(false);
        } else {
          o.go = this.add.container(0, gt, [pit]).setDepth(-4).setVisible(false);
        }
      } else if (o.type === 'block') {
        const art = this.blockArt(o);
        const img = this.add.image(0, gt, art).setOrigin(0.5, 1).setDepth(0).setVisible(false);
        o.dispH = BLOCK.UNIT_H * (o.height ?? 1);
        img.setScale(o.dispH / img.height);
        if (img.displayWidth > BLOCK.MAX_W) img.scaleX = BLOCK.MAX_W / img.width;
        o.colW = Math.min(img.displayWidth, BLOCK.MAX_W) * (1 - BLOCK.INSET_SIDE * 2);
        o.go = img;
      } else {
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

  // Pure function of `t` (music.seek). No offset, no accumulation → never drifts.
  positionObstacles(t) {
    const gt = this.groundTop;
    const pb = this.player.body;

    for (const o of this.obstacles) {
      const x = PLAYER.X + (o.time - t) * this.pps;
      const onScreen = x > -220 && x < GAME.WIDTH + 220;
      o.go.setVisible(onScreen);
      if (!onScreen) continue;
      o.go.x = x;

      if (Math.abs(x - PLAYER.X) > 260) continue;

      if (o.type === 'gap') {
        const half = o.dispW / 2;
        const onMainGround = pb.onFloor() && !this.onBlock;
        if (onMainGround && pb.right > x - half && pb.left < x + half) return this.die();
      } else if (o.type === 'block') {
        const half = o.colW / 2;
        const top = gt - o.dispH;
        if (pb.right > x - half && pb.left < x + half) {
          if (pb.bottom <= top + BLOCK.LAND_TOL && pb.velocity.y >= 0) {
            this.player.y = top;
            pb.setVelocityY(0);
            this.onBlock = true;
            this.lastOnGroundAt = this.elapsed;
          } else if (pb.bottom > top + BLOCK.LAND_TOL) {
            return this.die();
          }
        }
      } else {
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
    this.started = true; // begin the run on first input (robust to muted/locked audio)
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
    let fr;
    if (vy < -500) fr = 3;
    else if (vy < -150) fr = 4;
    else if (vy < 150) fr = 5;
    else if (vy < 500) fr = 6;
    else fr = 7;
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
    this.player.setTexture('run');
    this.player.play('die');
    this.cameras.main.shake(180, 0.012);
    this.cameras.main.flash(120, 196, 66, 22);
    if (this.music && this.music.isPlaying) this.music.stop();

    this.popText(`${Math.floor((this.curT / this.duration) * 100)}%`, '#ffe9b0');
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

    this.debugOn = DEBUG.SHOW_SEEK;
    this.debugText = this.add
      .text(GAME.WIDTH / 2, 22, '', { ...style, fontSize: '14px', color: '#8ff0ff' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(110)
      .setVisible(this.debugOn);

    this.hint = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 70, 'TAP / SPACE — jump   (press D for sync debug)', {
        ...style,
        fontSize: '18px',
      })
      .setOrigin(0.5)
      .setDepth(101);
    this.tweens.add({ targets: this.hint, alpha: 0, delay: 3000, duration: 700 });

    // Countdown during the quiet intro so the obstacle-free start is clear.
    this.readyText = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 + 8, '', { ...style, fontSize: '24px', color: '#ffd24a' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(101);
  }

  updateHud(t) {
    const pct = Phaser.Math.Clamp(t / this.duration, 0, 1);
    this.progressFill.width = GAME.WIDTH * pct;
    this.pctText.setText(`${Math.floor(pct * 100)}%`);
  }

  popText(msg, color) {
    const t = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 - 40, msg, { fontFamily: 'monospace', fontSize: '48px', color })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(120);
    this.tweens.add({ targets: t, scale: 1.3, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  bigText(y, msg, size, color) {
    return this.add
      .text(GAME.WIDTH / 2, y, msg, { fontFamily: 'monospace', fontSize: `${size}px`, color })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(45);
  }

  // ===========================================================================
  // Backgrounds scroll as a parallax loop. Each vista's left edge is faded
  // (baked in the build step); laying them with that much overlap makes each one
  // dissolve into the next while everything keeps moving — no hard seam.
  createBackgrounds() {
    this.bgImgs = [];
    this.bgOffsets = [];
    let cum = 0;
    for (const key of BG.KEYS) {
      const img = this.add.image(0, 0, key).setOrigin(0, 0).setDepth(-20);
      img.setScale(GAME.HEIGHT / img.height);
      this.bgImgs.push(img);
      this.bgOffsets.push(cum);
      cum += img.displayWidth * (1 - BG.FADE_FRAC); // overlap by the fade width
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
      const img = this.bgImgs[i];
      let x = this.bgOffsets[i] - off;
      if (x + img.displayWidth < 0) x += this.bgTotal; // wrap to the right
      img.x = x;
      // Right-hand (incoming) vista draws on top so its faded left edge
      // crossfades over the outgoing vista underneath.
      img.setDepth(-20 + x * 0.00005);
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
    // Background-load the song so create() never blocks on audio decode.
    const existing = this.registry.get('music');
    if (existing) {
      this.music = existing;
      this.music.stop();
      this.tryStartMusic();
      return;
    }
    if (this.cache.audio.exists(AUDIO.SONG_KEY)) {
      this.createMusic();
      return;
    }
    this.load.audio(AUDIO.SONG_KEY, AUDIO.SONG_URL);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      if (!this.music && this.cache.audio.exists(AUDIO.SONG_KEY)) this.createMusic();
    });
    this.load.start();
  }

  createMusic() {
    this.music = this.sound.add(AUDIO.SONG_KEY, { loop: false, volume: AUDIO.VOLUME });
    this.registry.set('music', this.music);
    this.tryStartMusic();
  }

  tryStartMusic() {
    const start = () => {
      if (!this.music || this.music.isPlaying || this.isDead || this.won) return;
      // Start at the current world time so a late-arriving song doesn't jump.
      this.music.play({ seek: this.started ? Math.max(0, this.curT) : 0 });
    };
    if (this.sound.locked) this.sound.once(Phaser.Sound.Events.UNLOCKED, start);
    else start();
  }
}
