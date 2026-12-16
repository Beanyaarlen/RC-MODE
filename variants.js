// Three original trims of the same rear-drive coupé. Body inertia, road
// gearing and torque remain different even with the same performance preset.
export const editions={
  base:{name:'Kaze R6',description:'Seimbang untuk kota dan latihan drift.',
    paint:0,rim:0,mass:1290,inertia:1980,torque:1,fullShift:7110,
    tune:{final:4.10,lock:52,grip:100,power:100,angle:37,bias:63},setup:{}},
  gt:{name:'Kaze R6 GT',description:'Gigi panjang dan buritan stabil di tikungan cepat.',
    paint:2,rim:1,mass:1380,inertia:2260,torque:1.22,fullShift:6200,
    tune:{final:3.50,lock:40,grip:105,power:100,angle:35,bias:62},
    setup:{gear1:3.09,gear2:1.879,gear3:1.365,gear4:.948,gear5:.811,gear6:.700,gear7:.597,
      frontSpring:110,rearSpring:106,damping:112,rearDamping:108,roll:56,height:-10,
      brakePower:108,handPower:100,flywheel:110,coast:45,camberF:-1.4,camberR:-1.2}},
  rs:{name:'Kaze R6 RS',description:'Lebih ringan dan cepat melintang saat rem tangan ditarik.',
    paint:3,rim:2,mass:1180,inertia:1640,torque:1.04,fullShift:5830,
    tune:{final:3.70,lock:76,grip:100,power:100,angle:47,bias:65},
    setup:{gear1:3.19,gear2:2.02,gear3:1.383,gear4:1.01,gear5:.821,gear6:.711,gear7:.61,
      frontSpring:103,rearSpring:110,damping:97,rearDamping:105,roll:50,height:-15,
      brakePower:95,handPower:107,flywheel:85,coast:64,camberF:-1.6,camberR:-1.1}}
};
export const editionFor=id=>Object.hasOwn(editions,id)?editions[id]:editions.base;
