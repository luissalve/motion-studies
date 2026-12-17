const fs=require('node:fs');
const text=p=>fs.readFileSync(p,'utf8').replaceAll('\r','');
const data=(p,mime)=>'data:'+mime+';base64,'+fs.readFileSync(p).toString('base64');
const root='alpine-src/';
const web=[
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261213_161927_b2a810dd-1463-4edd-bed7-b5499cc5327b.mp4",
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261213_161930_d5746f74-e791-4735-910d-44fa2992512e.mp4",
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261213_161933_f4aacb64-d042-490f-bf60-94f1864eed2a.mp4",
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261213_161937_40a0f2b6-9401-430f-86c1-5dffd58d9c66.mp4",
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261213_161940_0dd76633-2a94-49d9-abfc-fe0b5823d9f6.mp4"
];
const stills=Array.from({length:7},(_,i)=>data('media/still-'+i+'.webp','image/webp'));
const fonts=['playfair-display','montserrat'];
const vendor=text('vendor/mp4box.min.js');
if(/<\/script/i.test(vendor))throw Error("unsafe script");
const values={
  mp4box:vendor,
  credits:[...fonts,'mp4box'].map(f=>text('vendor/'+f+'.LICENSE')).join('\n').replaceAll('--','—'),
  playfair:data('vendor/playfair-display.woff2','font/woff2'),montserrat:data('vendor/montserrat.woff2','font/woff2'),
  layers:stills.map((url,i)=>'<div class="layer" data-k="'+i+'"><img src="'+url+'" alt=""'+(i?' decoding="async"':' fetchpriority="high"')+'></div>').join('\n'),
  timeline:text(root+'timeline.js'),flight:text(root+'flight.js'),css:text(root+'style.css')
};
const template=text(root+'index.template.html');
const offline=process.argv.includes('--offline');
{
  const target=offline?'Halden-Peaks':'docs/halden-peaks';
  fs.mkdirSync(target,{recursive:true});
  const list=offline?web.map((_,i)=>data('media/flight-'+i+'.mp4','video/mp4')):web;
  values.ui=text(root+'ride.js').replace('__videos__',()=>JSON.stringify(list));
  const doc=template.replace(/__([a-z0-9]+)__/g,(_,key)=>{if(!values[key])throw Error(key);return values[key]});
  fs.writeFileSync(target+'/index.html',doc);
  console.log(target,doc.length);
}
