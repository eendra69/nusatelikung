import type { Territory } from './types';

// Compatibility IDs are preserved for faction abilities; visible names are in data.ts.
// china = Front Pembaruan, as = Koalisi Utara, aus = Koalisi Selatan, rusia = Konsorsium.
export const NUSANTARA_TERRITORIES: Territory[] = [
  {id:0,name:'Aceh',short:'Aceh',sector:'Barat',resource:'Logistik',port:false,initialOwner:'indonesia',neighbors:[1,2],x:-7.3,z:-2},
  {id:1,name:'Riau–Kepri',short:'Riau–Kepri',sector:'Barat',resource:'Dana',port:true,initialOwner:'rusia',neighbors:[0,2,3,8],x:-6.1,z:-.45},
  {id:2,name:'Sumatra Barat',short:'Sumbar',sector:'Barat',resource:'Intel',port:false,initialOwner:'indonesia',neighbors:[0,1,3],x:-6.8,z:.5},
  {id:3,name:'Sumatra Selatan',short:'Sumsel',sector:'Barat',resource:'Logistik',port:false,initialOwner:'indonesia',neighbors:[1,2,4,8],x:-5.3,z:1.5},
  {id:4,name:'Jawa Barat',short:'Jabar',sector:'Barat',resource:'Dana',port:true,initialOwner:'indonesia',neighbors:[3,5],x:-3.85,z:2.35},
  {id:5,name:'Jawa Tengah',short:'Jateng',sector:'Barat',resource:'Intel',port:false,initialOwner:'china',neighbors:[4,6,8],x:-2.3,z:2.45},
  {id:6,name:'Jawa Timur',short:'Jatim',sector:'Tengah',resource:'Dana',port:true,initialOwner:'indonesia',neighbors:[5,7,9,10],x:-.7,z:2.55},
  {id:7,name:'Bali–Lombok',short:'Bali–Lombok',sector:'Tengah',resource:'Dana',port:false,initialOwner:'indonesia',neighbors:[6,12],x:1.15,z:2.8},
  {id:8,name:'Kalimantan Barat',short:'Kalbar',sector:'Tengah',resource:'Intel',port:false,initialOwner:'indonesia',neighbors:[1,3,5,9],x:-2.7,z:-1.65},
  {id:9,name:'Kalimantan Timur',short:'Kaltim',sector:'Tengah',resource:'Logistik',port:false,initialOwner:'indonesia',neighbors:[6,8,10,11],x:-.9,z:-1.15},
  {id:10,name:'Sulawesi Selatan',short:'Sulsel',sector:'Tengah',resource:'Logistik',port:true,initialOwner:'indonesia',neighbors:[6,9,11,12,13,14],x:1.4,z:.5},
  {id:11,name:'Sulawesi Utara',short:'Sulut',sector:'Tengah',resource:'Intel',port:false,initialOwner:'as',neighbors:[9,10,14],x:1.9,z:-1.65},
  {id:12,name:'NTT',short:'NTT',sector:'Timur',resource:'Intel',port:false,initialOwner:'aus',neighbors:[7,10,13],x:3.45,z:3.1},
  {id:13,name:'Maluku',short:'Maluku',sector:'Timur',resource:'Logistik',port:true,initialOwner:'indonesia',neighbors:[10,12,14,15,17],x:4,z:.85},
  {id:14,name:'Maluku Utara',short:'Malut',sector:'Timur',resource:'Dana',port:false,initialOwner:'indonesia',neighbors:[10,11,13,15],x:3.9,z:-1.3},
  {id:15,name:'Papua Barat',short:'Papua Barat',sector:'Timur',resource:'Logistik',port:true,initialOwner:'indonesia',neighbors:[13,14,16],x:5.8,z:-.1},
  {id:16,name:'Papua Tengah',short:'Papua Tengah',sector:'Timur',resource:'Dana',port:false,initialOwner:'indonesia',neighbors:[15,17],x:7.4,z:.45},
  {id:17,name:'Papua Selatan',short:'Papua Selatan',sector:'Timur',resource:'Intel',port:false,initialOwner:'indonesia',neighbors:[13,16],x:7.05,z:1.85},
];

export interface SeaRoute { name: string; links: [number,number][]; label: { x:number; z:number } }
export const SEA_ROUTES: SeaRoute[] = [
  {name:'Selat Malaka',links:[[0,1]],label:{x:-6.7,z:-2.5}},
  {name:'Selat Sunda',links:[[3,4]],label:{x:-4.5,z:2.8}},
  {name:'Selat Makassar',links:[[9,10],[9,11]],label:{x:.45,z:-.95}},
  {name:'Laut Banda',links:[[10,13],[10,12],[12,13]],label:{x:2.75,z:1.55}},
];
