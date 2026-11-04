let startupTimer, startupBusy=false, startupDone=false, startupStopped=false, startupAttempts=0, startupNext=0;
function startupMessage(message){$('#startup-message').textContent=t(message);}
function scheduleStartup(){
 clearTimeout(startupTimer);
 if(startupDone||startupStopped||startupBusy)return;
 if(!navigator.onLine){startupMessage('Du bist offline. Sobald die Verbindung zurück ist, geht es automatisch weiter.');return;}
 if(document.hidden)return;
 startupTimer=setTimeout(startKontor,Math.max(0,startupNext-Date.now()));
}
async function startKontor(){
 if(startupDone||startupStopped||startupBusy)return;
 if(!navigator.onLine||document.hidden){scheduleStartup();return;}
 startupBusy=true;
 startupMessage(startupAttempts?'Die Verbindung wird erneut hergestellt …':'Verbindung wird hergestellt …');
 try{
  page=pageNames[location.hash.slice(1)]?location.hash.slice(1):'orders';
  await refresh();startupDone=true;clearTimeout(startupTimer);showAccessDenied();
 }catch(error){
  if(error.status===401||error.status===403){
   startupStopped=true;$('#login-form').dataset.stopped='true';
   startupMessage('Deine Anmeldung ist abgelaufen. Bitte melde dich erneut mit Discord an.');
   $('#startup-signin').classList.remove('hidden');
  }else if(error.status&&error.status<500&&![408,429].includes(error.status)){
   startupStopped=true;$('#login-form').dataset.stopped='true';
   startupMessage('Das Kontor konnte nicht geladen werden. Bitte informiere die Kontorleitung.');
  }else{
   startupAttempts++;
   const delay=Math.min(1000*2**Math.min(startupAttempts-1,5),30000)+Math.floor(Math.random()*250);
   startupNext=Date.now()+Math.max(delay,Number.isFinite(error.retryAfter)?Math.max(0,Math.min(error.retryAfter,2147480000)):0);
   startupMessage(typeof error.code==='string'&&error.code.startsWith('DISCORD_')?error.message:'Die Verbindung dauert länger. Wir versuchen es automatisch erneut …');
  }
 }finally{startupBusy=false;if(!startupDone&&!startupStopped)scheduleStartup();}
}
window.addEventListener('online',()=>{if(!startupAttempts)startupNext=0;scheduleStartup();});
window.addEventListener('offline',()=>{if(!startupDone&&!startupStopped){clearTimeout(startupTimer);startupMessage('Du bist offline. Sobald die Verbindung zurück ist, geht es automatisch weiter.');}});
document.addEventListener('visibilitychange',scheduleStartup);
void startKontor();
