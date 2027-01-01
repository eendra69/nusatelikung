import type { Faction, President } from './types';
import { NUSANTARA_TERRITORIES } from './map';
export const TERRITORIES = NUSANTARA_TERRITORIES;
export const FACTION_META: Record<Faction, {name:string;color:string;icon:string;ability:string}> = {
  as:{name:'Koalisi Utara',color:'#52a7ef',icon:'★',ability:'Satu token per ronde boleh di mana saja. Wilayah awal: Sulawesi Utara.'},
  china:{name:'Perlawanan',color:'#efb54c',icon:'◆',ability:'Menang seri langsung melawan Indonesia. Wilayah awal: Jawa Tengah.'},
  rusia:{name:'Konsorsium',color:'#bd89ed',icon:'✦',ability:'Menukar dua token sendiri sebelum dibuka, kecuali Gertak. Tanpa bonus bertahan di wilayah awal Riau–Kepri.'},
  aus:{name:'Koalisi Selatan',color:'#57c5a4',icon:'✶',ability:'Bonus bertahan +2 hanya di wilayah awal NTT.'},
};
export const PRESIDENTS: President[] = ['bebas-aktif','nasionalis','pragmatis','populis','koalisi-rapuh'];
export const PRESIDENT_META: Record<President,{name:string;title:string;description:string;quote:string}> = {
  'bebas-aktif':{name:'Arunika Pradipa',title:'Bebas Aktif',description:'Indonesia mendapat tambahan pertahanan +1 melawan pemain terkuat.',quote:'Keseimbangan adalah seni menjaga jarak.'},
  nasionalis:{name:'Baskara Wiyanta',title:'Nasionalis',description:'Pada akhir ronde 3 dan 6, Indonesia mengambil satu wilayah acak pemain terkuat, kecuali wilayah terakhirnya.',quote:'Kedaulatan tak boleh berhenti di pidato.'},
  pragmatis:{name:'Laras Sembada',title:'Pragmatis',description:'Token 3 faksi pilihan Istana bernilai 4. Token Indonesia: 3, 3, 2, 2 (penyesuaian keseimbangan).',quote:'Hari ini, kerja sama punya arah baru.'},
  populis:{name:'Tirta Daniswara',title:'Populis',description:'Wilayah yang direbut pemain pada ronde sebelumnya kehilangan bonus bertahan.',quote:'Mandat baru harus diuji kembali.'},
  'koalisi-rapuh':{name:'Nirmala Candrani',title:'Koalisi Rapuh',description:'Mulai ronde 4, bonus bertahan Indonesia menjadi 0. Token Indonesia: 3, 3, 3, 2, 2 (penyesuaian keseimbangan).',quote:'Kesepakatan kita perlu dijaga, setiap hari.'},
};
