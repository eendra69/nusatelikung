import type { Faction, Order, Plans, President, Proposal, Token } from './core/types';

/** One real round with a fixed seed and fixed rivals, so every lesson always plays out the same way. */
export const LESSON: { seed: number; president: President; seat: Faction; rivals: Omit<Plans, 'as'>; proposal: Proposal; orders: Order[] } = {
  seed: 1456, president: 'populis', seat: 'as',
  rivals: {
    china: [{ token: 3, territory: 6 }, { token: 2, territory: 4 }, { token: 1, territory: 5 }, { token: 0, territory: 8 }],
    rusia: [{ token: 3, territory: 3 }, { token: 2, territory: 2 }, { token: 1, territory: 1 }, { token: 0, territory: 0 }],
    aus: [{ token: 3, territory: 10 }, { token: 2, territory: 7 }, { token: 1, territory: 12 }, { token: 0, territory: 13 }],
  },
  proposal: { from: 'rusia', to: 'as', kind: 'pakta', territory: 1 },
  orders: [{ token: 3, territory: 9 }, { token: 2, territory: 14 }, { token: 1, territory: 11 }, { token: 0, territory: 10 }],
};

/** What a step may look at. Read-only: the lesson never changes the rules. */
export interface View { phase: string; pact: boolean; orders: Order[]; selected: Token | null; betrayed: boolean; battles: number[]; opened: boolean }
export interface Step {
  title: string; text: string | ((v: View) => string);
  /** Selectors the player may use now. The first one is pointed at. */
  targets: (v: View) => string[];
  /** With a label the step waits for that button, otherwise for `done`. */
  next?: string; done?: (v: View) => boolean;
  /** Panel part to bring into view, when it is not the target itself. */
  show?: string;
  /** The one legal placement while this step is active. */
  order?: Order;
}
const go = () => ['#advance'];
const lay = (order: Order, title: string, text: string): Step => ({
  title, text, order, done: v => v.orders.some(o => o.token === order.token && o.territory === order.territory),
  targets: v => v.selected === order.token ? [`[data-region="${order.territory}"]`, `[data-token="${order.token}"]`] : [`[data-token="${order.token}"]`],
});
const [carrier, jet, boat, bluff] = LESSON.orders;

export const STEPS: Step[] = [
  { title: 'Anda memimpin Koalisi Utara', text: 'Indonesia memegang 14 wilayah. Dalam 6 ronde, semua pemain harus menurunkannya menjadi 4 atau kurang. Gagal: semua kalah. Berhasil: poin tertinggi menang.', targets: () => ['.id-warning'], next: 'Lanjut' },
  { title: 'Kabar Istana', text: 'Setiap permainan punya satu presiden fiktif yang mengubah satu aturan. Tekan Mulai negosiasi.', targets: go, done: v => v.phase !== 'news' },
  { title: 'Terima Pakta', text: 'Konsorsium mengajak bersekutu. Pakta memberi poin jika ditepati, dan lebih banyak bagi yang berkhianat sendirian. Terima dulu.', targets: () => ['.proposal [data-yes]'], done: v => v.pact },
  { title: 'Janji tidak mengikat', text: 'Dengan kartu di panel, Anda juga bisa berjanji, mengajak, atau mengancam. Siapa pun boleh ingkar, tetapi lawan mengingatnya.', show: '.deal-kinds', targets: go, done: v => v.phase !== 'nego' },
  lay(carrier, 'Serang dengan token 3', 'Ketuk kapal induk, lalu Kaltim yang menyala. Boleh juga diseret. Total tertinggi merebut wilayah.'),
  lay(jet, 'Rebut wilayah kosong', 'Wilayah tanpa token tetap bertahan dengan nilai 1. Jet bernilai 2 cukup jika Malut tidak dijaga.'),
  lay(boat, 'Jaga rumah', 'Pemilik mendapat bonus bertahan +1. Kapal patroli di Sulut menjadi 1 + 1 = 2.'),
  lay(bluff, 'Pasang Gertak', 'Balon ini bernilai 0, tetapi memberi 1 poin jika bertemu token 3 pemain lain. Taruh di Sulsel, wilayah yang diincar banyak pihak.'),
  { title: 'Setia atau khianat?', text: 'Sama-sama setia: +1. Khianat sendirian: +2. Sama-sama khianat: −1. Pilih diam-diam, lalu kunci token Anda.', targets: () => ['.pact-choice', '#advance'], done: v => v.phase !== 'place' },
  { title: 'Semua token tertutup', text: 'Kini terlihat siapa mengincar wilayah mana, tetapi bukan angkanya. Konsorsium boleh menukar dua tokennya. Buka semua token.', targets: go, done: v => v.phase !== 'russia' },
  {
    title: 'Saatnya membuka', targets: go, done: v => v.phase === 'score',
    text: v => {
      if (v.battles.length > 1) return v.opened ? 'Jet Anda merebut Malut, dan Sulut aman. Lanjut ke wilayah yang diperebutkan.' : 'Wilayah tanpa perebutan dibuka lebih dulu.';
      if (v.battles[0] === carrier.territory) return v.opened ? 'Kapal induk Anda 3, Indonesia 1 + 1 = 2. Kaltim milik Anda.' : 'Indonesia juga memasang token di Kaltim. Cukupkah kapal induk Anda?';
      return v.opened ? 'Gertak berhasil: token 3 Koalisi Selatan terpancing, Anda +1 poin. Mereka seri 3 lawan 3 dengan Indonesia, jadi pemilik lama bertahan.' : 'Terakhir, Sulsel. Siapa yang terpancing balon Anda?';
    },
  },
  { title: 'Hitung poin', text: v => `Tiap wilayah 1 poin, ditambah Gertak dan Pakta. ${v.betrayed ? 'Anda berkhianat sendirian: +2, tetapi Konsorsium akan dendam.' : 'Anda dan Konsorsium setia: masing-masing +1.'} Unggul sendirian di satu sektor memberi +2.`, targets: () => ['#scoreboard'], next: 'Lanjut' },
  { title: 'Incar labelnya', text: 'Anda kini punya satu Logistik, satu Intel, dan satu Dana. Kuasai dua yang sama, lebih banyak dari pemain lain: Logistik memperjauh token, Intel mengintip Indonesia, Dana +2 poin.', targets: () => ['[data-region="9"]'], next: 'Lanjut' },
  { title: 'Anda siap bermain', text: 'Dua hal lagi: kekuatan seri antara dua pemain diputuskan lewat duel, dan wilayah yang direbut di ronde 6 bernilai 2 poin. Panduan lengkap ada di tombol ?.', targets: () => [], next: 'Lanjut ke ronde 2' },
];
/** Always available, whatever the step asks for. */
const FREE = '#coach,.screen-overlay,#mute-button,#sound-panel,#rules-button';

export class Coach {
  index = 0;
  private seen = '';
  private node = document.createElement('section');
  constructor(private host: HTMLElement, private view: () => View, private finish: (stay: boolean) => void) {
    this.node.id = 'coach'; this.node.setAttribute('role', 'status'); host.append(this.node); document.body.classList.add('tutoring');
    for (const type of ['pointerdown', 'click'] as const) document.addEventListener(type, this.guard, true);
    this.node.addEventListener('click', e => {
      const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-coach]')?.dataset.coach;
      if (hit === 'skip') this.finish(false);
      else if (hit === 'next') { if (this.index === STEPS.length - 1) this.finish(true); else { this.index++; this.draw(); } }
    });
  }
  get step() { return STEPS[this.index]; }
  close() { for (const type of ['pointerdown', 'click'] as const) document.removeEventListener(type, this.guard, true); this.node.remove(); this.clear(); document.body.classList.remove('tutoring'); }
  /** Move past finished steps. Runs before the screen is drawn so the board already shows the new step. */
  sync() { const v = this.view(); while (this.step.done?.(v)) this.index++; }
  private clear() { document.querySelectorAll('.coach-target').forEach(e => e.classList.remove('coach-target')); }
  /** Point at the current target again; the panel is rebuilt on every draw. */
  draw() {
    const v = this.view(), s = this.step, text = typeof s.text === 'string' ? s.text : s.text(v), last = this.index === STEPS.length - 1, key = `${this.index}/${text}`;
    this.clear();
    const found = s.targets(v).map(q => document.querySelector<HTMLElement>(q)).filter(e => e !== null);
    for (const e of s.order ? found.slice(0, 1) : found) e.classList.add('coach-target');
    if (!this.node.innerHTML || key !== this.seen) this.node.innerHTML = `<div class="coach-head"><span>Latihan ${this.index + 1} / ${STEPS.length}</span><button class="text-button" data-coach="skip">${last ? 'Ke menu' : 'Lewati'}</button></div><h3>${s.title}</h3><p>${text}</p>${s.next ? `<button class="primary" data-coach="next">${s.next} →</button>` : ''}`;
    // The main button is always visible, so only other panel targets need scrolling.
    const look = s.show ? document.querySelector(s.show) : found[0]?.id === 'advance' ? null : found[0];
    if (look?.closest('#control-panel')) look.scrollIntoView({ block: 'center' });
    this.seen = key; this.dodge(found[0]);
  }
  /** Keep the note off the thing it points at. */
  private dodge(target?: HTMLElement) {
    this.node.classList.remove('up'); if (!target || !this.host.contains(target)) return;
    const a = this.node.getBoundingClientRect(), b = target.getBoundingClientRect();
    if (a.right + 6 > b.left && a.left < b.right && a.top - 6 < b.bottom && a.bottom > b.top) this.node.classList.add('up');
  }
  private guard = (e: Event) => {
    const t = e.target as HTMLElement, v = this.view();
    if (t.closest(FREE) || this.step.targets(v).some(q => t.closest(q)) && t.closest('button,input,label')) return;
    if (t.id === 'game-canvas' && this.step.order && v.selected === this.step.order.token) return;
    e.stopPropagation(); if (e.type !== 'click') return;
    e.preventDefault(); this.node.classList.remove('nudge'); void this.node.offsetWidth; this.node.classList.add('nudge');
  };
}
