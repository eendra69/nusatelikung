import { TERRITORIES } from './core/data';
import { createGame, indonesiaReach, INDONESIA_WIN_THRESHOLD, indonesiaCount, RESOURCE_RULES } from './core/engine';
import { DUEL_SECONDS, duelAngle, duelMiss, duelSwing } from './drama';
import type { Faction, Order, Owner, Plans, President, Proposal, Token } from './core/types';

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

/** Pictures and names come from the game, so the lesson shows exactly what the board shows. */
export interface LessonArt { token: (t: Token) => string; emblem: (o: Owner) => string; symbol: (o: Owner) => string; name: (o: Owner) => string; label: (what: string) => string; dial: string }
export const CHAPTERS = ['Tujuan', 'Papan', 'Token', 'Giliran'] as const;
export interface Page { chapter: number; title: string; html: (a: LessonArt) => string; targets: string[]; /** Region whose neighbour lines are drawn. */ links?: number }
const row = (picture: string, text: string) => `<li><span class="lesson-pic">${picture}</span><span>${text}</span></li>`;
const rows = (...list: string[]) => `<ul class="lesson-rows">${list.join('')}</ul>`;
const points = (what: string, value: string) => `<li><span>${what}</span><b>${value}</b></li>`;
const regions = (ids: number[]) => ids.map(id => `[data-region="${id}"]`);
const HOME = TERRITORIES.find(t => t.initialOwner === LESSON.seat)!, LIMIT = INDONESIA_WIN_THRESHOLD - 1, START = indonesiaCount(createGame(LESSON.seed, LESSON.president));

/** Read before the practice round, in the side panel. What a page talks about is outlined on the screen. */
const RAIDED = indonesiaReach(createGame(LESSON.seed));
export const PAGES: Page[] = [
  {
    chapter: 0, title: 'Apa tujuan permainan?', targets: ['.id-warning'],
    html: a => `<p>Ada empat pemain, dan kamu memimpin <b>${a.name('as')}</b>.</p>${rows(
      row(a.emblem('indonesia'), `<b>Tujuan bersama.</b> Kalian punya 6 ronde untuk memangkas Indonesia dari ${START} wilayah jadi <b>${LIMIT} atau kurang</b>. Kalau gagal, semua kalah.`),
      row(a.emblem('as'), '<b>Tujuanmu.</b> Kalau tujuan bersama tercapai, yang menang adalah pemain dengan <b>poin tertinggi</b>.'))}<p class="lesson-note">Jadi, pemain lain itu teman sekaligus saingan. Kotak merah di kanan atas menunjukkan berapa wilayah lagi yang harus direbut.</p>`,
  },
  {
    chapter: 0, title: 'Dari mana poin didapat?', targets: ['#scoreboard'],
    html: () => `<ul class="lesson-points">${points('Tiap wilayah yang kamu kuasai', '+1')}${points('Wilayah terbanyak di satu sektor, tanpa seri', '+2')}${points('Unggul label Dana', `+${RESOURCE_RULES.fundPoints}`)}${points('Gertakmu memancing token 3 pemain lain', '+1')}${points('Pakta dengan pemain lain', '−1 sampai +2')}${points('Wilayah yang kamu rebut di ronde 6', '+1 lagi')}</ul><p class="lesson-note">Cek poin di papan skor bawah. Angka kecil di lambang adalah peringkat. Ingat, poin wilayah, sektor, dan Dana ikut hilang kalau wilayahnya direbut.</p>`,
  },
  {
    chapter: 1, title: 'Siapa menguasai apa?', targets: regions([HOME.id]),
    html: a => `<p>Ada ${TERRITORIES.length} wilayah di peta. Tiap kartu kecil adalah satu wilayah, dan lambang di pojoknya menunjukkan siapa pemiliknya:</p><ul class="lesson-owners">${(['as', 'china', 'rusia', 'aus', 'indonesia'] as Owner[]).map(o => `<li>${a.emblem(o)}<b>${a.symbol(o)}</b> ${a.name(o)}</li>`).join('')}</ul><p class="lesson-note">Yang ditandai biru itu ${HOME.name}, wilayah pertamamu. Semua pemain mulai dengan satu wilayah.</p><p class="small-only">Di layar kecil, nama wilayahnya diganti nomor.</p>`,
  },
  {
    chapter: 1, title: 'Arti tanda di kartu wilayah', targets: regions([10]),
    html: a => `<div class="lesson-plate"><i class="coin">${a.emblem('indonesia')}</i><b>Sulsel</b><span>${a.label('Logistik')} Logistik</span><i>${a.label('Pelabuhan')}</i></div><p>Di bawah nama wilayah ada <b>label</b>. Kumpulkan minimal ${RESOURCE_RULES.minimum} label yang sama dan jadilah yang terbanyak, nanti kamu dapat bonusnya:</p>${rows(
      row(a.label('Logistik'), '<b>Logistik:</b> satu token boleh melompat sejauh 2 wilayah.'),
      row(a.label('Intel'), '<b>Intel:</b> ngintip satu token Indonesia.'),
      row(a.label('Dana'), `<b>Dana:</b> +${RESOURCE_RULES.fundPoints} poin.`),
      row(a.label('Pelabuhan'), '<b>Jangkar:</b> cuma penanda pelabuhan.'),
      row('<i class="lesson-threat">⚔\uFE0E2</i>', '<b>Tanda merah:</b> dua pemain bisa menyerang wilayahmu.'),
      row(`<i class="lesson-threat">⚔\uFE0E${a.emblem('indonesia')}</i>`, '<b>Tanda merah berlambang:</b> Indonesia juga bisa menyerangnya.'),
      row('<i class="lesson-glow"></i>', '<b>Bingkai kuning:</b> kamu boleh memasang token di sini.'))}`,
  },
  {
    chapter: 1, title: 'Tiga sektor', targets: [...regions(TERRITORIES.filter(t => t.sector === 'Tengah').map(t => t.id)), '#sectors'],
    html: () => `<p>Peta dibagi jadi tiga sektor, masing-masing 6 wilayah:</p><ul class="lesson-points">${(['Barat', 'Tengah', 'Timur'] as const).map(s => points(`<b>${s}</b><small>${TERRITORIES.filter(t => t.sector === s).map(t => t.short).join(', ')}</small>`, '+2')).join('')}</ul><p class="lesson-note">Yang ditandai itu sektor Tengah. Punya wilayah terbanyak di satu sektor? Kamu dapat +2. Indonesia ikut dihitung, lho. Siapa yang unggul bisa dicek di bawah peta.</p>`,
  },
  {
    chapter: 2, title: 'Empat tokenmu', targets: [],
    html: a => `<p>Tiap ronde, pasang keempat tokenmu di empat wilayah berbeda. Tenang, ronde berikutnya semua kembali ke tanganmu.</p><ul class="lesson-tokens">${([[3, 'Kapal induk', 'Paling kuat. Simpan untuk wilayah rebutan.'], [2, 'Jet', 'Cukup untuk merebut wilayah yang tidak dijaga.'], [1, 'Kapal patroli', 'Cocok untuk jaga rumah.'], [0, 'Gertak', 'Cuma balon, kekuatannya nol. Tapi kalau ada token 3 pemain lain yang terpancing, kamu dapat +1 poin.']] as [Token, string, string][]).map(([t, name, use]) => `<li>${a.token(t)}<b class="lesson-value">${t}</b><span><b>${name}</b>${use}</span></li>`).join('')}</ul>`,
  },
  {
    chapter: 2, title: 'Di mana token boleh dipasang?', links: HOME.id, targets: regions([HOME.id, ...HOME.neighbors]),
    html: a => `<p>Di <b>wilayahmu sendiri</b> dan <b>tetangganya</b>. Yang ditandai biru itu ${HOME.name} dan tetangganya.</p>${rows(
      row(a.emblem('as'), `<b>Kemampuan ${a.name('as')}:</b> satu token per ronde bebas dipasang di mana saja. Tiap faksi punya keahlian berbeda.`),
      row('<i class="line-key"></i>', '<b>Garis putih tebal:</b> menuju semua tetangga. Ketuk saja wilayah mana pun.'),
      row('<i class="line-key sea"></i>', '<b>Garis putus-putus:</b> tetangga yang dipisahkan laut.'))}<p class="lesson-note">Tidak usah dihafal. Begitu kamu memilih token, tempat yang boleh langsung menyala kuning.</p><p class="small-only">Garis tipis berujung titik cuma menunjukkan letak kartu itu di daratan.</p>`,
  },
  {
    chapter: 2, title: 'Siapa yang merebut wilayah?', targets: [],
    html: a => `<p><b>Total tertinggi menang.</b> Pemilik wilayah biasanya dapat bonus bertahan +1, walaupun tidak memasang token.</p><div class="lesson-sum"><div>${a.emblem('as')}<span>Penyerang</span><b>3</b></div><em>lawan</em><div>${a.emblem('indonesia')}<span>Pemilik</span><b>1 + 1 = 2</b></div></div><p class="lesson-result">3 lawan 2, jadi wilayahnya jatuh ke penyerang.</p>${rows(
      row('=', '<b>Dua pemain seri:</b> adu ketepatan lewat duel. Caranya ada di halaman berikutnya.'),
      row('=', '<b>Seri dengan Indonesia:</b> pemilik lama bertahan. Cuma Perlawanan yang bisa menang.'))}`,
  },
  {
    chapter: 2, title: 'Seri? Duel dulu!', targets: [],
    html: a => `<p>Kalau <b>kamu dan satu pemain lain</b> sama kuat, misalnya 3 lawan 3, wilayahnya jadi milik yang menang duel.</p><div class="lesson-duel"><div class="dial">${a.dial}<i class="dial-zone"></i><i class="needle"></i></div><div><button class="secondary" data-coach="duel">Tekan sekarang!</button><p class="duel-note" role="status">Coba tekan saat jarum menunjuk ke atas, di bagian hijau.</p></div></div>${rows(
      row('1×', `<b>Cuma sekali tekan</b> dalam ${DUEL_SECONDS} detik. Kalau tidak menekan, kamu dianggap meleset.`),
      row('A/L', '<b>Pakai keyboard?</b> A untuk sisi kiri, L untuk sisi kanan.'),
      row(a.emblem('indonesia'), '<b>Indonesia tidak ikut duel.</b> Kalau ia ikut seri, pemilik lama biasanya bertahan.'))}<p class="lesson-note">Tidak suka adu refleks? Nyalakan Duel otomatis di menu, nanti pemenangnya diundi.</p>`,
  },
  {
    chapter: 2, title: 'Indonesia menyerang balik', targets: regions([HOME.id, ...HOME.neighbors.filter(id => RAIDED.has(id))]),
    html: a => `<p>Indonesia tidak diam saja. Tiap ronde ia memasang token, biasanya <b>3, 3, 2, 1</b>. Tempatnya acak: di wilayahnya sendiri atau <b>tetangganya, termasuk milikmu</b>.</p><div class="lesson-sum"><div>${a.emblem('indonesia')}<span>Indonesia</span><b>3</b></div><em>lawan</em><div>${a.emblem('as')}<span>Kamu</span><b>2 + 1 = 3</b></div></div><p class="lesson-result">Seri! Kamu pemiliknya, jadi kamu bertahan.</p>${rows(
      row(`<i class="lesson-threat">⚔\uFE0E${a.emblem('indonesia')}</i>`, '<b>Tanda ini di kartu wilayahmu:</b> awas, Indonesia bisa menyerangnya ronde ini.'),
      row('1', '<b>Tidak dijaga?</b> Wilayahmu biasanya cuma bernilai 1, jadi token 2 atau 3 Indonesia bisa merebutnya lagi.'))}`,
  },
  {
    chapter: 3, title: 'Enam tahap setiap ronde', targets: ['#phase-strip'],
    html: () => `<p>Semua pemain main bersamaan. Kamu sedang di tahap mana? Lihat di atas papan.</p><ol class="lesson-stages">${[
      ['Kabar Istana', 'Presiden bikin aturan apa kali ini?'],
      ['Nego', 'Bikin Pakta, umbar janji, ajak menyerbu, atau ancam.'],
      ['Pasang token', 'Pasang empat token diam-diam. Kalau punya Pakta, pilih Setia atau Khianat.'],
      ['Tukar Konsorsium', 'Giliran Konsorsium saja. Kamu bisa lihat letak token lawan, tapi bukan angkanya.'],
      ['Buka', 'Semua token dibuka. Siapa dapat apa?'],
      ['Skor', 'Cek poin dan sisa wilayah Indonesia, lalu lanjut ke ronde berikutnya.'],
    ].map(([name, what]) => `<li><b>${name}</b>${what}</li>`).join('')}</ol><p class="lesson-note">Yuk, coba satu ronde. Tenang, kamu dipandu terus.</p>`,
  },
];

/** What a step may look at. Read-only: the lesson never changes the rules. */
export interface View { phase: string; stage: string; pact: boolean; orders: Order[]; selected: Token | null; betrayed: boolean; battles: number[]; opened: boolean }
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
  { title: 'Kabar Istana', text: 'Presiden fiktif ini mengubah satu aturan main. Baca dulu di panel, lalu tekan Mulai nego.', targets: go, done: v => v.phase !== 'news' },
  { title: 'Terima Pakta', text: 'Konsorsium mengajak bersekutu. Kalau ditepati, dua-duanya dapat poin. Yang khianat sendirian dapat lebih banyak. Terima saja dulu.', targets: () => ['.proposal [data-yes]'], done: v => v.pact },
  { title: 'Janji tinggal janji', text: 'Lewat kartu di panel, kamu juga bisa berjanji, mengajak, atau mengancam. Siapa pun boleh ingkar, tapi lawan bakal ingat.', show: '.deal-kinds', targets: go, done: v => v.phase !== 'nego' },
  lay(carrier, 'Serang dengan token 3', 'Ketuk kapal induk, lalu Kaltim yang menyala. Diseret juga boleh. Total tertinggi yang menang.'),
  lay(jet, 'Rebut wilayah kosong', 'Wilayah yang tidak dijaga tetap bernilai 1. Jet bernilai 2, jadi cukup kalau Malut kosong.'),
  lay(boat, 'Jaga rumah', 'Pemilik mendapat bonus bertahan +1. Kapal patroli di Sulut menjadi 1 + 1 = 2. Tanda merah di kartunya berarti Indonesia bisa menyerang balik.'),
  lay(bluff, 'Pasang Gertak', 'Balon ini nilainya 0, tapi kamu dapat 1 poin kalau ada token 3 pemain lain yang terpancing. Taruh di Sulsel, banyak yang mengincarnya.'),
  { title: 'Setia atau khianat?', text: 'Sama-sama setia: +1. Khianat sendirian: +2. Sama-sama khianat: −1. Pilih diam-diam, lalu kunci tokenmu.', targets: () => ['.pact-choice', '#advance'], done: v => v.phase !== 'place' },
  { title: 'Semua token tertutup', text: 'Sekarang kelihatan siapa mengincar apa, tapi angkanya belum. Konsorsium boleh menukar dua tokennya dulu. Yuk, buka semuanya.', targets: go, done: v => v.phase !== 'russia' },
  {
    title: 'Saatnya membuka', targets: go, done: v => v.phase === 'score',
    text: v => {
      if (v.battles.length > 1) return v.opened ? 'Jetmu merebut Malut, dan Sulut aman. Sekarang wilayah yang jadi rebutan.' : 'Wilayah yang tenang dibuka duluan.';
      if (v.battles[0] === carrier.territory) return v.opened ? 'Kapal indukmu 3, Indonesia 1 + 1 = 2. Kaltim milikmu!' : 'Indonesia juga memasang token di Kaltim. Kapal indukmu cukup kuat?';
      return v.opened ? 'Gertak berhasil! Token 3 Koalisi Selatan terpancing, kamu dapat +1 poin. Mereka juga cuma seri 3 lawan 3 dengan Indonesia, jadi pemilik lama bertahan.' : 'Terakhir, Sulsel. Siapa yang terpancing balonmu?';
    },
  },
  { title: 'Hitung poin', text: v => `Tiap wilayah 1 poin, lalu ditambah Gertak dan Pakta. ${v.betrayed ? 'Kamu khianat sendirian: +2, tapi siap-siap, Konsorsium bakal dendam.' : 'Kamu dan Konsorsium setia: masing-masing +1.'} Unggul sendirian di satu sektor dapat +2.`, targets: () => ['#scoreboard'], next: 'Lanjut' },
  { title: 'Incar labelnya', text: 'Kamu sudah punya satu Logistik, satu Intel, dan satu Dana. Kumpulkan dua yang sama dan jadilah yang terbanyak: Logistik bikin token melompat jauh, Intel ngintip Indonesia, Dana +2 poin.', targets: () => ['[data-region="9"]'], next: 'Lanjut' },
  { title: 'Kamu siap main', text: 'Dua hal lagi: kalau dua pemain seri, kalian berduel seperti latihan jarum tadi. Lalu wilayah yang direbut di ronde 6 bernilai 2 poin. Lupa aturan? Tekan tombol ?.', targets: () => [], next: 'Lanjut ke ronde 2' },
];
/** The imagined rival in the practice duel. Real AI rivals are random: about this far off on average. */
const RIVAL_MISS = .45;
/** Always available, whatever the step asks for. */
const FREE = '#coach,[data-coach],.screen-overlay,#mute-button,#sound-panel,#rules-button';

export class Coach {
  index = 0;
  /** The explanation being read, or null once the practice round has begun. */
  page: number | null = 0;
  private seen = '';
  private node = document.createElement('section');
  constructor(private host: HTMLElement, private art: LessonArt, private view: () => View, private redraw: () => void, private finish: (stay: boolean) => void) {
    this.node.id = 'coach'; this.node.setAttribute('role', 'status'); host.append(this.node); document.body.classList.add('tutoring');
    for (const type of ['pointerdown', 'click'] as const) document.addEventListener(type, this.guard, true);
    document.addEventListener('click', this.act); this.panel.addEventListener('scroll', this.label); addEventListener('resize', this.label);
  }
  /** The practice needle on the duel page: when it started swinging, and how far off the last press was. */
  private swing = { start: 0, miss: null as number | null };
  private swinging = 0;
  private frame = () => {
    const needle = this.panel.querySelector<HTMLElement>('.lesson-duel .needle');
    if (!needle) { this.swinging = 0; return; }
    if (this.swing.miss === null) needle.style.transform = `rotate(${duelAngle(duelSwing(performance.now() - this.swing.start))}deg)`;
    this.swinging = requestAnimationFrame(this.frame);
  };
  private practise(button: HTMLElement) {
    const note = this.panel.querySelector<HTMLElement>('.duel-note')!;
    if (this.swing.miss !== null) { this.swing = { start: performance.now(), miss: null }; button.textContent = 'Tekan sekarang!'; note.textContent = 'Tunggu jarumnya ke atas...'; note.className = 'duel-note'; return; }
    const at = duelSwing(performance.now() - this.swing.start), miss = duelMiss(at), won = miss < RIVAL_MISS;
    this.swing.miss = miss; this.panel.querySelector<HTMLElement>('.lesson-duel .needle')!.style.transform = `rotate(${duelAngle(at)}deg)`;
    button.textContent = 'Coba lagi'; note.className = `duel-note ${won ? 'won' : 'lost'}`;
    note.textContent = won ? `${miss < .07 ? 'Pas banget!' : 'Cukup dekat!'} Lawan lebih meleset, jadi wilayahnya milikmu.` : `${at < .5 ? 'Jarumnya masih di kiri' : 'Jarumnya masih di kanan'}. Lawan lebih tepat, jadi wilayahnya milik lawan.`;
  }
  private act = (e: Event) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-coach]'), hit = button?.dataset.coach; if (!button || !hit) return;
    if (hit === 'skip') this.finish(false);
    else if (hit === 'next') { if (this.index === STEPS.length - 1) this.finish(true); else { this.index++; this.draw(); } }
    else if (hit === 'duel') this.practise(button);
    else if (hit === 'practice') this.turn(null);
    else if (hit === 'page') { if (button.id === 'page-next' && this.more()) { this.panel.scrollBy({ top: this.panel.clientHeight * .55 }); this.label(); } else this.turn(Number(button.dataset.page)); }
  };
  private get panel() { return document.querySelector<HTMLElement>('#control-panel')!; }
  /** Small screens: is part of the page still below the fold? */
  private more() { const p = this.panel; return this.page !== null && p.scrollTop + p.clientHeight < p.scrollHeight - 12; }
  private label = () => { const b = document.querySelector('#page-next'); if (b && this.page !== null) b.textContent = this.more() ? 'Baca terus ↓' : this.page === PAGES.length - 1 ? 'Mulai praktik →' : 'Lanjut →'; };
  private turn(page: number | null) {
    this.page = page !== null && page < PAGES.length ? page : null; this.redraw();
    this.panel.scrollTop = 0; this.label();
    document.querySelector<HTMLElement>('#page-next,#advance')?.focus({ preventScroll: true });
  }
  /** The page for the side panel. */
  pageHtml() {
    const at = this.page!, page = PAGES[at], last = at === PAGES.length - 1;
    return `<div class="lesson"><div class="lesson-top"><span>Tutorial · ${at + 1} / ${PAGES.length}</span><button class="text-button" data-coach="skip">Ke menu</button></div><nav class="lesson-tabs" aria-label="Bab tutorial">${CHAPTERS.map((name, i) => `<button data-coach="page" data-page="${PAGES.findIndex(p => p.chapter === i)}" ${i === page.chapter ? 'aria-current="step"' : ''}>${i + 1}. ${name}</button>`).join('')}</nav><h2>${page.title}</h2>${page.html(this.art)}${last ? '' : '<button class="text-button" data-coach="practice">Langsung praktik</button>'}</div><div class="action-bar lesson-bar">${at ? `<button class="secondary" data-coach="page" data-page="${at - 1}" aria-label="Halaman sebelumnya">←</button>` : ''}<button class="primary" id="page-next" data-coach="page" data-page="${at + 1}">${last ? 'Mulai praktik' : 'Lanjut'} →</button></div>`;
  }
  /** The region the current page explains with lines, if any. */
  get links() { return this.page === null ? undefined : PAGES[this.page].links; }
  get step() { return STEPS[this.index]; }
  close() { for (const type of ['pointerdown', 'click'] as const) document.removeEventListener(type, this.guard, true); document.removeEventListener('click', this.act); this.panel.removeEventListener('scroll', this.label); removeEventListener('resize', this.label); this.node.remove(); this.clear(); document.body.classList.remove('tutoring', 'reading'); }
  /** Move past finished steps. Runs before the screen is drawn so the board already shows the new step. */
  sync() { if (this.page !== null) return; const v = this.view(); while (this.step.done?.(v)) this.index++; }
  private clear() { document.querySelectorAll('.coach-target').forEach(e => e.classList.remove('coach-target')); }
  /** Point at the current target again; the panel is rebuilt on every draw. */
  draw() {
    this.node.hidden = this.page !== null; document.body.classList.toggle('reading', this.page !== null);
    if (this.page !== null) { this.clear(); for (const q of PAGES[this.page].targets) document.querySelector(q)?.classList.add('coach-target'); this.label(); cancelAnimationFrame(this.swinging); this.swing = { start: performance.now(), miss: null }; this.frame(); return; }
    const v = this.view(), s = this.step, text = typeof s.text === 'string' ? s.text : s.text(v), last = this.index === STEPS.length - 1, key = `${this.index}/${v.stage}/${text}`;
    this.clear();
    const found = s.targets(v).map(q => document.querySelector<HTMLElement>(q)).filter(e => e !== null);
    for (const e of s.order ? found.slice(0, 1) : found) e.classList.add('coach-target');
    if (!this.node.innerHTML || key !== this.seen) this.node.innerHTML = `<div class="coach-head"><span>${v.stage}</span><button class="text-button" data-coach="skip">${last ? 'Ke menu' : 'Lewati'}</button></div><h3>${s.title}</h3><p>${text}</p>${s.next ? `<button class="primary" data-coach="next">${s.next} →</button>` : ''}`;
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
    if (t.closest(FREE) || this.page === null && this.step.targets(v).some(q => t.closest(q)) && t.closest('button,input,label')) return;
    if (this.page === null && t.id === 'game-canvas' && this.step.order && v.selected === this.step.order.token) return;
    e.stopPropagation(); if (e.type !== 'click') return;
    e.preventDefault(); this.node.classList.remove('nudge'); void this.node.offsetWidth; this.node.classList.add('nudge');
  };
}
