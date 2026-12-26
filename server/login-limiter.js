/**
 * Small, bounded, per-IP login-attempt limiter for the localhost ERP demo.
 * A production multi-instance deployment should use a shared rate-limit store.
 */
export function createLoginLimiter({maxAttempts=12,windowMs=60_000,maxClients=2000,now=Date.now}={}) {
  const clients=new Map();
  return {
    consume(address) {
      const time=now();
      for (const [key,entry] of clients) if(entry.expires<=time) clients.delete(key);
      let entry=clients.get(address);
      if (!entry) {
        if(clients.size>=maxClients) return {allowed:false,retryAfter:Math.ceil(windowMs/1000)};
        entry={attempts:0,expires:time+windowMs};
        clients.set(address,entry);
      }
      if(entry.attempts>=maxAttempts) return {allowed:false,retryAfter:Math.max(1,Math.ceil((entry.expires-time)/1000))};
      entry.attempts++;
      return {allowed:true,retryAfter:0};
    }
  };
}
