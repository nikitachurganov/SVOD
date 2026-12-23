"""Original Foley and the final mux. Run after node render.cjs."""
import os, subprocess
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
ff = os.getenv('FFMPEG','../../product-hunt/.tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe')
sr = 48000
rng = np.random.default_rng(814)
mix = np.zeros(8*sr)
def add(at, d, fx):
    i = round(sr*at)
    t = np.arange(round(sr*d))/sr
    mix[i:i+len(t)] += fx(t)*np.minimum(1,t/.002)*np.minimum(1,(d-t)/.012)
def osc(freq):
    return np.sin(2*np.pi*np.cumsum(freq)/sr)
def noise(t,lo,hi):
    return signal.sosfilt(signal.butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),rng.normal(size=len(t)))
def plink(at,f,v,d=.17):
    add(at,d,lambda t: v*np.exp(-6*t/d)*(np.sin(2*np.pi*f*t)+.32*np.sin(2*np.pi*1.52*f*t)+.45*noise(t,2200,4200)))
def swish(at,d,v):
    add(at,d,lambda t:v*np.sin(np.pi*t/d)**2*noise(t,380,2450))
def boing(at,f1,f2,d,v,w=0):
    def tone(t):
        phase = osc(f1+(f2-f1)*(t/d)**.7+w*np.sin(t*46)*np.exp(-3*t/d))
        return v*np.sin(np.pi*(t/d)**.75)**.75*(phase+.14*(2*phase**2-1))
    add(at,d,tone)
def step(at,f,v):
    add(at,.23,lambda t:v*np.exp(-23*t)*(osc(f+200*np.exp(-68*t))+.85*noise(t,150,1500)))
    add(at+.01,.092,lambda t:.48*v*np.exp(-36*t)*noise(t,600,3400))
for i in range(16):
    plink(.04+i*.089,1100 if i%2 else 843,.19,.075)
for at in [.03,.62,1.12,7.63]:
    swish(at,.21,.23)
    plink(at+.12,720,.09,.08)
def buzz(t):
    env = (.14+.07*np.cos(87*t)+.14*(np.sin(31*t)>0))
    return env*(.47*noise(t,640,4200)+.26*osc(115+18*np.sin(t*89))+.12*osc(207+9*np.sin(t*88)))
for at,d in [(1.43,.67),(2.18,.18),(3.54,.41),(4.1,.37),(4.73,.34),(5.43,.65),(6.1,.25),(7.13,.34)]:
    add(at,d,lambda t:buzz(t)*np.sin(np.pi*t/d)**.6)
boing(1.53,375,828,.16,.25)
plink(1.72,1150,.15,.45)
boing(2.51,275,142,.23,.14)
swish(2.73,.47,.35)
boing(2.75,193,538,.29,.26)
step(3.35,87,.58)
boing(3.38,197,126,.25,.23,83)
boing(3.92,290,555,.49,.18,60)
swish(4.41,.29,.32)
step(4.69,94,.52)
boing(4.73,468,210,.38,.21,120)
swish(5.08,.38,.32)
step(5.45,87,.57)
boing(5.46,380,124,.57,.27,165)
step(6.05,125,.31)
boing(6.47,173,635,.34,.28)
swish(6.48,.46,.39)
step(7.02,92,.65)
plink(7.03,819,.22,.33)
plink(7.035,1287,.15,.28)
boing(7.04,357,134,.23,.29)
plink(7.76,720,.12,.17)
def room(delay):
    impulse = np.zeros(11000)
    impulse[0] = 1
    impulse[delay:] = rng.normal(size=len(impulse)-delay)*np.exp(-np.arange(len(impulse)-delay)/1900)*.005
    return signal.fftconvolve(mix,impulse)[:len(mix)]
audio = np.tanh(np.stack([room(611),room(852)],axis=1)*3)
write('foley.wav',sr,(audio*30000).astype('int16'))
subprocess.run([ff,'-v','error','-y','-i','silent.mp4','-i','foley.wav','-c:v','copy','-af','loudnorm=I=-14:TP=-1.6:LRA=4,volume=-0.9dB','-ar','48000','-c:a','aac','-b:a','192k','-movflags','+faststart','Arkady.mp4'],check=True)

