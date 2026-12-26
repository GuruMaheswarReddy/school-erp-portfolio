/**
 * Keep API error and session-expiry handling independent of React so it can
 * be tested without launching the UI.
 */
export async function requestJson(path,options={},token='',onExpired=()=>{},fetcher=fetch) {
  const response=await fetcher('/api'+path,{
    ...options,
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...options.headers}
  });
  if(response.status===401&&token&&path!=='/login'){
    onExpired(token);
    throw new Error('Your session expired. Please sign in again.');
  }
  if(response.status===204)return;
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Request failed');
  return data;
}
