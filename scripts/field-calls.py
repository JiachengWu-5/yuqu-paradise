"""Trim open field recordings for the app. Supply a local dir containing selection.json and raw/.
    python scripts/field-calls.py dist-apk/review31
Only permissively licensed audio recordings are used. Source and license information
stays in the installed, offline guide. Ten stylized bird sounds are synthesized below.
"""
import sys, subprocess, re, json, wave, math
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
root=Path(sys.argv[1])
sys.path.insert(0,str(root/'packages'))
import numpy as np
fs=24000
dest=Path('public/calls')
dest.mkdir(exist_ok=True,parents=True)
records=json.loads((root/'selection.json').read_text(encoding='utf-8'))
studio=root/'listening'
studio.mkdir(exist_ok=True)

def media(args,chunk=None):
 return subprocess.run(['ffmpeg','-v','error','-nostdin','-hide_banner',*map(str,args)],check=True,input=chunk,stdout=subprocess.PIPE,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0)).stdout
def soft_filter(sample,hz):
 # Remove constant wind and traffic noise with a continuous, frequency-smoothed mask.
 N=768; step=N//4; taper=np.hanning(N)
 s=np.pad(sample,(N,N))
 frames=np.lib.stride_tricks.sliding_window_view(s,N)[::step]
 X=np.fft.rfft(frames*taper,axis=1)
 P=np.abs(X)**2 + 1e-14
 bg=np.quantile(P,.20,axis=0)
 G=np.clip(1.-hz*bg/P,0,1)**.65
 for axis in [1,0,0]:
  G=.5*G+.25*(np.roll(G,-1,axis)+np.roll(G,1,axis))
 floor=.11 if hz>=4 else .25
 X*=floor+(1.-floor)*G
 parts=np.fft.irfft(X,axis=1)*taper
 output=np.zeros_like(s,dtype=np.float64)
 for j,x in enumerate(parts):output[j*step:j*step+N]+=x
 return output[N:-N]/1.5
def decode(entry):
 i=entry['i']
 # Include context either side of the call for estimating background levels.
 start=max(entry['start']-1.75,0)
 delta=round((entry['start']-start)*fs)
 source=root/'raw'/(entry['file']+'.audio')
 low=entry['low']
 filt=f'highpass=f={low}:poles=2,highpass=f={low*.67:.1f}:poles=2,lowpass=f=10400'
 b=media(['-ss',start,'-i',source,'-t',entry['duration']+3.56,'-vn','-ac',1,'-ar',fs,'-af',filt,'-f','f32le','-'])
 x=np.frombuffer(b,dtype='float32').astype(float)
 assert len(x)>delta+fs*.32,(i,len(x),delta)
 denoise={0:7,5:5,67:6,52:4,18:4,56:6,25:4}.get(i,2.3)
 y=soft_filter(x,denoise)
 clip=y[delta:delta+round(entry['duration']*fs)]
 if i==0:
  t=np.arange(len(clip))/fs
  clip*=np.interp(t,[0,.095,.20,.50,.58,.80],[.095,.15,1,1,.16,.05])
 return clip
def finish(x):
 x=x-np.mean(x)
 frame=round(.01*fs)
 block=x[:len(x)//frame*frame].reshape(-1,frame)
 power=np.mean(block**2,axis=1)
 rms=max(1e-8,np.sqrt(max(np.mean(power),np.percentile(power,96)/3.7)))
 y=.89*np.tanh(x*.14/rms)
 n=min(round(fs*.059),len(x)//4)
 y[:n]*=np.sin(np.linspace(0,np.pi/2,n))**2
 y[-n:]*=np.cos(np.linspace(0,np.pi/2,n))**2
 return y
def wav(file,y):
 with wave.open(str(file),'wb') as f:
  f.setparams((1,2,fs,len(y),'NONE','not compressed'))
  f.writeframes(np.asarray(y*32766,dtype='<i2').tobytes())

def foley(i):
 # Individual non-musical voice gestures: uneven breath noise, harmonic
 # resonance, inflections, tongue pulses, bill strikes and a short reflection.
 rng=np.random.default_rng(i*7927)
 sound=np.zeros(3*fs)
 end=0
 def call(delay,d,curve,texture=.035,vib=19,pulse=0,amps=(1,.4,.15,.08),volume=1,attack=.13,tail=.29):
  nonlocal end
  n=round(d*fs)
  t=np.arange(n)/fs; u=t/d
  haze=np.interp(t,np.linspace(0,d,max(4,int(d*80))),rng.normal(size=max(4,int(d*80))))
  f=np.interp(u,np.linspace(0,1,len(curve)),curve)
  f*=1.+texture*(haze*.25+np.sin(t*2*np.pi*vib)*.63+1.6*rng.normal(size=n))
  phase=np.cumsum(f)*2*np.pi/fs
  y=sum(a*np.sin((k+1)*phase+.56*k) for k,a in enumerate(amps))
  y*=1+.175*haze
  y+=rng.normal(size=n)*texture*.23
  if pulse:y*=.83+.17*np.sin(t*2*np.pi*pulse+np.sin(u*6)*1.8)
  env=np.minimum(1,u/attack)**.88*np.minimum(1,(1-u)/tail)**1.4
  y=y*volume*env
  at=round(delay*fs)
  for later,gain in [(0,1),(.042,.092),(.082,.035),(.129,.02)]:
   j=at+round(later*fs); end=max(end,n+j)
   sound[j:j+n]+=y*gain
 if i==19:
  for j in range(2):call(.1+j*1.02,.55,[286,337,366,344,266],.017,16,23,(1,.41,.22,.02),1-j*.28,.2,.45)
 elif i==28:
  for j in range(2):call(.1+j*.46,.31-j*.07,[369,630,584,461,370],.085,43,67,(.42,.72,1,.56,.39,.17),1-j*.35,.1,.29)
 elif i==34:
  for j in range(4):
   s=1-.069*j
   call(.1+j*.314,.27-j*.024,[302*s,415*s,294*s,245*s,197*s],.094,35,101,(.6,.53,.9,.6,.98,.85,.3,.12),1-j*.16,.14,.43)
 elif i==42:
  call(.11,.79,[636,777,879,926,900,746,455],.028,22,17,(.89,.66,.5,.24,.28))
  call(1.03,.58,[665,794,880,830,612],.04,27,27,(1,.71,.66,.16),.86)
 elif i==48:
  for j in range(3):call(.1+j*.56,.44,[169,182,172,172,138],.03,18,25,(1,.76,.36,.14),1-j*.14,.28,.42)
 elif i==55:
  call(.08,.31,[1202,1697,1865,1840,1730],.011,45,42,(.99,.36,.08))
  call(.49,.58,[1451,1902,1929,1824,1769,1542],.013,33,35,(.93,.28,.04))
 elif i==61:
  for j in range(4):
   call(.1+j*.135,.083,[870,576,238,211],.194,64,0,(1,.84,.28,.66,.4),1-.17*j,.04,.94)
  call(.81,.39,[288,329,345,282,206],.093,23,48,(1,.8,.55,.33,.11),.42)
 elif i==64:
  call(.08,.36,[480,772,694,589,418],.097,43,87,(.62,1,.67,.46,.09))
  call(.78,.63,[493,707,589,636,534,406],.068,51,91,(.6,.98,.62,.39,.18),.79)
 elif i==69:
  for j in range(3):call(.1+j*.624,.445+.089*j,[112,123,112,93,84],.038,16,18,(1,.77,.41,.31,.07),1-j*.08,.17,.71)
 elif i==70:
  for j in range(11):
   f=rng.uniform(2140,3550)
   call(.12+j*.152,.126,[f,f*1.27,f*.83,f*1.11,f*.89],.014,51,82,(.94,.23),rng.uniform(.4,1))
 else:raise ValueError('no voice gesture for '+str(i))
 y=sound[:end+round(fs*.055)]
 # A small diffuse reflection and breath keep soft voices audible on phone speakers.
 k=np.arange(round(.17*fs))
 tail=rng.normal(size=len(k))*np.exp(-k/(.036*fs))
 tail[:round(.009*fs)]=0
 tail/=np.linalg.norm(tail)+1e-9
 y+=.16*np.convolve(y,tail,mode='full')[:len(y)]
 rustle=rng.normal(0,1,len(y))
 y+=np.std(y)*.103*np.convolve(rustle,np.ones(9)/3,mode='same')
 return y

def credit(e):
 base=dict(id=e['i'],bird=e['name'],species=e['taxon'])
 if not e.get('file'):return dict(**base,kind='foley')
 info=json.loads((root/'raw'/(e['file']+'.json')).read_text(encoding='utf-8'))
 m=info['media']
 license=m['license'].replace('http:','https:').rstrip('/')+'/'
 assert re.fullmatch(r'https://creativecommons.org/(licenses/(by|by-sa)/(1.0|2.0|2.5|3.0|4.0)|publicdomain/zero/1.0)/',license)
 lic='CC0 1.0' if 'zero/' in license else ('CC BY-SA ' if '/by-sa/' in license else 'CC BY ')+license.split('/')[-2]
 creator=m.get('creator') or info.get('recordist') or m.get('rightsHolder')
 source=m.get('references') or info['source']
 link=info['source']
 if 'xeno-canto.org' in m['identifier']:
  key=re.search(r'XC([0-9]+)',m['identifier'])[1]
  source=link='https://xeno-canto.org/'+key
 assert creator and source.startswith('https://'),(e['i'],source)
 title=info.get('title') or (e['taxon']+' · '+source.rsplit('/',1)[-1])
 return dict(**base,kind='recording',creator=creator,title=title,license=lic,licenseUrl=license,source=source,track=m['identifier'],observation=link,fromSecond=e['start'],seconds=e['duration'])
def encode(e):
 i=e['i']
 c=credit(e)
 x=finish(decode(e) if e.get('file') else foley(i))
 out=dest/('%02d.mp3'%i)
 args=['-y','-f','f32le','-ac',1,'-ar',fs,'-i','-','-c:a','libmp3lame','-b:a','80k','-id3v2_version',3]
 if c['kind']=='recording':
  args+=['-metadata','artist='+c['creator'],'-metadata','title='+c['title'],'-metadata','copyright='+c['licenseUrl'],'-metadata','comment=Excerpt, filtered, leveled, faded and resampled. '+c['source']]
 else:args+=['-metadata','title='+e['name']+' · 游戏拟声']
 media([*args,out],x.astype('<f4').tobytes())
 after=np.frombuffer(media(['-i',out,'-f','f32le','-ar',fs,'-ac',1,'-']),dtype='<f4')
 assert len(after)>=fs*.37 and abs(len(after)-len(x))<=.1*fs and np.max(abs(after))<1.02 and np.mean(after**2)>1e-4,(i,len(after),len(x),np.max(abs(after)))
 return c,after

if __name__=='__main__':
 with ThreadPoolExecutor(4) as pool: result=list(pool.map(encode,records))
 credits=[row[0]for row in result]
 assert len(credits)==72 and all(c['id']==i for i,c in enumerate(credits))
 (dest/'credits.json').write_text(json.dumps(credits,ensure_ascii=False,indent=1),encoding='utf-8')
 print('recordings',sum(c['kind']=='recording'for c in credits),'foley',sum(c['kind']=='foley'for c in credits))
 for j in range(12):
  y=[];secs=0
  for c,x in result[j*6:j*6+6]:
   print(j,round(secs,2),c['id'],c['bird'],round(len(x)/fs,2),round(float(np.max(abs(x))),2),round(20*math.log10(float(np.std(x))),1))
   secs+=len(x)/fs+.22
   y.extend([x,np.zeros(round(fs*.22))])
  wav(studio/('calls'+str(j)+'.wav'),np.concatenate(y))
