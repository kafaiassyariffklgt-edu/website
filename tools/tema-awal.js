/* Skrip sebaris awal (dimasukkan ke <head> setiap halaman sebelum CSS).
   Menetapkan tema/saiz teks/gerakan/kontras sebelum lukisan pertama supaya
   tiada kelipan. Kekalkan selari dengan apply() dalam js/modules/tetapan.js. */
(function(){try{var p=JSON.parse(localStorage.getItem('kafai:pilihan:v1')||'{}'),r=document.documentElement;
if(p.tema==='cerah'||p.tema==='gelap')r.setAttribute('data-tema',p.tema);
if(p.teks==='besar')r.classList.add('teks-besar');else if(p.teks==='besaran')r.classList.add('teks-besaran');
if(p.kurangkanGerakan===true)r.classList.add('reduce-motion');
if(p.kontrasTinggi===true)r.setAttribute('data-kontras','tinggi');
if(p.padat===true)r.setAttribute('data-padat','ya');}catch(e){}})();
