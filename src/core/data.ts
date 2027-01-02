import type { Faction, President } from './types';
import { NUSANTARA_TERRITORIES } from './map';
export const TERRITORIES = NUSANTARA_TERRITORIES;
export const FACTION_META: Record<Faction, {name:string;color:string;icon:string;ability:string}> = {
  as:{name:'Koalisi Utara',color:'#52a7ef',icon:'★',ability:'Satu token per ronde bebas dipasang di mana saja. Mulai dari Sulawesi Utara.'},
  china:{name:'Front Pembaruan',color:'#efb54c',icon:'◆',ability:'Kalau seri lawan Indonesia, Front Pembaruan yang menang. Mulai dari Jawa Tengah.'},
  rusia:{name:'Konsorsium',color:'#bd89ed',icon:'✦',ability:'Boleh menukar dua token sendiri sebelum dibuka, kecuali Gertak. Mulai dari Riau–Kepri, tapi tanpa bonus bertahan di sana.'},
  aus:{name:'Koalisi Selatan',color:'#57c5a4',icon:'✶',ability:'Mulai dari NTT, dan bonus bertahannya di sana +2.'},
};
export const PRESIDENTS: President[] = ['bebas-aktif','nasionalis','pragmatis','populis','koalisi-rapuh'];
export const PRESIDENT_META: Record<President,{name:string;title:string;description:string;quote:string}> = {
  'bebas-aktif':{name:'Arunika Pradipa',title:'Bebas Aktif',description:'Indonesia dapat tambahan pertahanan +1 saat melawan pemain terkuat.',quote:'Keseimbangan adalah seni menjaga jarak.'},
  nasionalis:{name:'Baskara Wiyanta',title:'Nasionalis',description:'Di akhir ronde 3 dan 6, Indonesia mengambil satu wilayah acak dari pemain terkuat, asal bukan wilayah terakhirnya.',quote:'Kedaulatan tak boleh berhenti di pidato.'},
  pragmatis:{name:'Laras Sembada',title:'Pragmatis',description:'Token 3 milik faksi kesayangan Istana bernilai 4. Token Indonesia: 3, 3, 2, 2.',quote:'Hari ini, kerja sama punya arah baru.'},
  populis:{name:'Tirta Daniswara',title:'Populis',description:'Wilayah yang baru direbut pemain di ronde sebelumnya belum punya bonus bertahan.',quote:'Mandat baru harus diuji kembali.'},
  'koalisi-rapuh':{name:'Nirmala Candrani',title:'Koalisi Rapuh',description:'Mulai ronde 4, Indonesia tidak lagi punya bonus bertahan. Token Indonesia: 3, 3, 3, 2, 2.',quote:'Kesepakatan kita perlu dijaga, setiap hari.'},
};
