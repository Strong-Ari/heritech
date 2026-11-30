/* ═════════ Visite guidée commentée ═════════
   Une voix raconte le site, le visiteur est conduit d'un lieu à l'autre,
   et les informations utiles s'affichent devant lui au fil du commentaire.
   Le visiteur peut mettre en pause, passer une étape ou reprendre la main à tout moment. */

import { trackX } from './monde.js';

const T = (z) => trackX(z); // la piste serpente : on la suit

/* Le scénario. Chaque étape : un trajet, un regard, des phrases dites, des informations montrées. */
export const STEPS = [
  {
    title: 'Bienvenue sur le site',
    path: [[1, 116]], look: [0, 3, 60], pitch: -0.02,
    lines: [
      'Bienvenue sur le permis Anta Mining, au nord de Bongouanou, en Côte d’Ivoire.',
      'Je vous accompagne pendant cette visite d’un site d’orpaillage, reconstitué en trois dimensions d’après notre visite d’immersion chez Lagune Exploration Afrique.',
      'Laissez-vous guider. Vous pouvez faire une pause ou reprendre la main à tout moment.',
    ],
    facts: [['Lieu', 'Permis Anta Mining, Bongouanou'], ['Société', 'Lagune Exploration Afrique (LEA)'], ['Durée de la visite', 'environ 6 minutes']],
  },
  {
    title: 'Le camp',
    path: [[T(104), 104], [8, 94]], look: [18, 1.5, 74],
    lines: [
      'Nous entrons dans le camp. C’est ici que l’équipe arrive chaque matin, en pick-up, par la piste de latérite.',
      'Sous l’abri, les cuves blanches stockent l’eau. Le groupe électrogène, à gauche, fournit le courant.',
      'Sur un site encadré, l’accès est contrôlé et le port du casque est obligatoire.',
    ],
    facts: [['Sol', 'Latérite rouge, compactée'], ['Équipement', 'Cuves d’eau, groupe électrogène, pick-up'], ['Sécurité', 'Accès réservé, casque obligatoire']],
    spot: 0,
  },
  {
    title: 'La zone décapée',
    path: [[T(70), 70], [T(48), 48], [-6, 42]], look: [-22, 0, 40], pitch: -0.12,
    lines: [
      'À gauche de la piste, la zone décapée. La terre rouge de surface a été retirée pour atteindre les couches plus profondes.',
      'Elle est mise de côté, en tas, pour reboucher la fosse à la fin des travaux.',
      'C’est ici que le géologue nous a montré la carte du permis et la grille des points à prélever.',
    ],
    facts: [['Grille de prélèvement', 'un point tous les 100 mètres'], ['Terre de surface', 'gardée pour remettre le site en état']],
    spot: 3,
  },
  {
    title: 'Le bord de la fosse',
    path: [[T(24), 24], [3, 10]], look: [-4, -4, -48], pitch: -0.14,
    lines: [
      'Nous voici au bord de la fosse. Elle descend en gradins jusqu’à environ huit mètres de profondeur.',
      'Autour, les grands tas sont les déblais : le sable et les graviers sortis par la pelle.',
      'Au fond, l’eau est jaune parce qu’elle est chargée de terre très fine.',
    ],
    facts: [['Profondeur', 'environ 8 mètres'], ['Forme', 'gradins taillés par la pelle'], ['Eau', 'jaune, chargée de sédiments']],
    spot: 1,
  },
  {
    title: 'Les couches du sol',
    path: [[6, -8], [9, -26], [10, -40]], look: [12, -2, -64], pitch: 0.02,
    lines: [
      'Descendons dans la fosse. La paroi se lit comme un livre, de haut en bas.',
      'D’abord la latérite rouge, puis une couche de graviers brun-orangé, puis la roche altérée, plus claire.',
      'Le géologue note ces couches sur sa fiche : elles disent où l’or a des chances de se trouver.',
    ],
    facts: [], layers: true,
    spot: 6,
  },
  {
    title: 'La pompe et le lavage',
    path: [[16, -34], [20, -31]], look: [28, 0, -45], pitch: -0.08,
    lines: [
      'Ici, la motopompe aspire l’eau de la fosse. Elle sert à laver la terre pour séparer l’or.',
      'Sur un site encadré, on ne lave qu’à l’eau. Les produits chimiques comme le mercure sont interdits.',
    ],
    facts: [['Lavage', 'à l’eau seulement'], ['Interdit', 'mercure et produits chimiques']],
  },
  {
    title: 'Le point de prélèvement',
    path: [[6, -30], [-6, -32]], look: [-12, -0.8, -38], pitch: -0.3,
    lines: [
      'Nous arrivons à un point de prélèvement. Le géologue creuse une petite fosse et prend environ deux kilos de sol.',
      'L’échantillon part dans un sac étiqueté, et la fiche est remplie aussitôt sur la tablette HeriTech, même sans réseau.',
      'La position GPS, la couche et la profondeur sont enregistrées. Le siège la validera le jour même.',
    ],
    facts: [], fiche: true,
    spot: 5,
  },
  {
    title: 'Les bassins et les déblais',
    path: [[-16, -24], [-28, -18]], look: [-46, -2, -8], pitch: -0.1,
    lines: [
      'Les boues du lavage vont dans ce bassin. La terre se dépose au fond avant que l’eau ne retourne dans la nature.',
      'C’est une règle importante pour protéger les rivières et les champs des localités voisines.',
    ],
    facts: [['Rôle du bassin', 'laisser la terre se déposer'], ['Objectif', 'protéger les rivières et les cultures']],
    spot: 2,
  },
  {
    title: 'Fin de la visite',
    path: [[-12, -6], [-2, 14]], look: [-2, 8, -40], pitch: -0.08,
    lines: [
      'Voilà, la visite est terminée.',
      'Avec HeriTech, ce que le géologue note ici arrive au siège sans ressaisie, et les localités sont prévenues avant chaque passage d’équipe.',
      'Vous pouvez maintenant explorer le site librement, et regarder les vidéos tournées sur place, aux points jaunes.',
    ],
    facts: [['Terrain', 'fiches sur tablette, hors ligne'], ['Siège', 'validation le jour même'], ['Localités', 'prévenues par SMS et message vocal']],
  },
];

/* ───────── voix ───────── */
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang));
  const score = (v) => (/natural|neural|online/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (/fr-FR/i.test(v.lang) ? 1 : 0) + (/denise|eloise|vivienne|henri|remy|amelie|thomas/i.test(v.name) ? 1 : 0);
  return vs.sort((a, b) => score(b) - score(a))[0] ?? null;
}

export class Guide {
  constructor({ player, groundY, onSpot, ui }) {
    this.player = player; this.groundY = groundY; this.onSpot = onSpot; this.ui = ui;
    this.active = false; this.paused = false; this.voiceOn = 'speechSynthesis' in window;
    this.voice = null;
    if ('speechSynthesis' in window) {
      const load = () => { this.voice = pickVoice(); };
      load(); speechSynthesis.onvoiceschanged = load;
    }
  }

  start(from = 0) {
    this.active = true; this.paused = false; this.i = from - 1; this.run = (this.run ?? 0) + 1;
    this.ui.open();
    this.next();
  }
  stop() {
    this.active = false; this.run++; this.move = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    this.ui.close();
  }
  togglePause() {
    if (!this.active) return;
    this.paused = !this.paused;
    if (this.paused) { if ('speechSynthesis' in window) speechSynthesis.cancel(); }
    else if (this.phase === 'talk') this.talk(this.line); // on reprend la phrase en cours
    this.ui.paused(this.paused);
  }
  toggleVoice() {
    this.voiceOn = !this.voiceOn;
    if (!this.voiceOn && 'speechSynthesis' in window) speechSynthesis.cancel();
    if (this.active && !this.paused && this.phase === 'talk') this.talk(this.line);
    this.ui.voice(this.voiceOn);
  }
  skip() { if (!this.active) return; if ('speechSynthesis' in window) speechSynthesis.cancel(); this.run++; this.paused = false; this.ui.paused(false); this.next(); }

  next() {
    this.i++;
    if (this.i >= STEPS.length) { this.ui.done(); this.stop(); return; }
    const s = STEPS[this.i], run = this.run;
    this.step = s; this.line = 0; this.phase = 'walk';
    this.ui.step(this.i, STEPS.length, s);
    // trajet : le visiteur marche jusqu'au lieu, puis se tourne vers ce qu'il faut regarder
    const pts = [[this.player.x, this.player.z], ...s.path];
    const len = pts.slice(1).reduce((a, p, k) => a + Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]), 0);
    this.move = { pts, len, d: 0, run, speed: len > 60 ? 5.5 : 3.6 };
    if (len < 0.5) this.arrive();
  }

  arrive() {
    const s = this.step;
    const ex = this.player.x, ez = this.player.z, ey = this.groundY(ex, ez) + 1.7;
    const dx = s.look[0] - ex, dz = s.look[2] - ez;
    const yaw = Math.atan2(-dx, -dz);
    const ty = this.groundY(s.look[0], s.look[2]) + s.look[1];
    const pitch = s.pitch ?? Math.atan2(ty - ey, Math.hypot(dx, dz));
    this.move = null; this.phase = 'turn';
    this.turn = { from: { yaw: this.player.yaw, pitch: this.player.pitch }, yaw: this.player.yaw + Math.atan2(Math.sin(yaw - this.player.yaw), Math.cos(yaw - this.player.yaw)), pitch, t: 0 };
  }

  /* une phrase à la fois : la voix, le sous-titre, et ce qu'on montre */
  talk(k) {
    const s = this.step, run = this.run;
    if (k >= s.lines.length) {
      this.phase = 'wait';
      setTimeout(() => { if (this.run === run && this.active && !this.paused) this.next(); }, 1600);
      return;
    }
    this.phase = 'talk'; this.line = k; const tk = this.tk = (this.tk ?? 0) + 1;
    const text = s.lines[k];
    this.ui.say(text, k, s);
    const done = () => { if (this.tk !== tk || this.run !== run || !this.active || this.paused) return; setTimeout(() => { if (this.tk === tk && this.run === run && !this.paused) this.talk(k + 1); }, 450); };
    if (this.voiceOn && 'speechSynthesis' in window) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR'; u.rate = 1.0; u.pitch = 1.0; if (this.voice) u.voice = this.voice;
      let fired = false; const end = () => { if (!fired) { fired = true; done(); } };
      u.onend = end; u.onerror = end;
      // filet de sécurité : certains navigateurs oublient l'événement de fin
      setTimeout(end, 2500 + text.split(/\s+/).length * 520);
      speechSynthesis.speak(u);
    } else {
      setTimeout(done, 1200 + text.split(/\s+/).length * 330);
    }
  }

  /* appelée à chaque image : fait avancer la marche et le regard */
  update(dt) {
    if (!this.active || this.paused) return false;
    const p = this.player;
    if (this.move) {
      const m = this.move;
      m.d = Math.min(m.len, m.d + m.speed * dt);
      // position sur la polyligne
      let rest = m.d, k = 1;
      for (; k < m.pts.length; k++) { const l = Math.hypot(m.pts[k][0] - m.pts[k - 1][0], m.pts[k][1] - m.pts[k - 1][1]); if (rest <= l || k === m.pts.length - 1) break; rest -= l; }
      const a = m.pts[k - 1], b = m.pts[k], l = Math.max(1e-6, Math.hypot(b[0] - a[0], b[1] - a[1])), u = Math.min(1, rest / l);
      const nx = a[0] + (b[0] - a[0]) * u, nz = a[1] + (b[1] - a[1]) * u;
      const dx = nx - p.x, dz = nz - p.z;
      if (Math.hypot(dx, dz) > 1e-4) {
        const yaw = Math.atan2(-dx, -dz), dy = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw));
        p.yaw += dy * Math.min(1, dt * 3);
        p.pitch += (-0.04 - p.pitch) * Math.min(1, dt * 2);
      }
      p.x = nx; p.z = nz;
      if (m.d >= m.len) this.arrive();
      return true;
    }
    if (this.phase === 'turn' && this.turn) {
      const tr = this.turn; tr.t = Math.min(1, tr.t + dt / 1.4);
      const e = tr.t * tr.t * (3 - 2 * tr.t);
      p.yaw = tr.from.yaw + (tr.yaw - tr.from.yaw) * e; p.pitch = tr.from.pitch + (tr.pitch - tr.from.pitch) * e;
      if (tr.t >= 1) { this.turn = null; this.talk(0); }
      return true;
    }
    return false;
  }
}
