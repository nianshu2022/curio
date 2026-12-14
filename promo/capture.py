from playwright.sync_api import sync_playwright
from pathlib import Path
import json,urllib.parse
def data(n):return json.loads(Path(n+'.json').read_text(encoding='utf8'))
b=data('bookmarks')
def route(r):
 u=urllib.parse.urlparse(r.request.url)
 k=u.path
 if u.hostname!='localhost':
  for x in b['items']:
   if x['favicon']==r.request.url:
    f=Path('assets/f%d'%x['id'])
    if f.exists():return r.fulfill(path=f,content_type='image/svg+xml' if b'<svg' in f.read_bytes()[:500] else 'image/png')
  return r.abort()
 if k.startswith('/api'):
  return r.fulfill(json={'/api/auth/me':dict(publicRead=True,authenticated=False),'/api/bootstrap':data('bootstrap'),'/api/bookmarks':b,'/api/ai/search':data('search')}.get(k,{}))
 f=Path('../dist/client')/(k.strip('/') or 'index.html')
 return r.fulfill(path=f) if f.is_file() else r.abort()
with sync_playwright() as pw:
 br=pw.chromium.launch(channel='chrome')
 p=br.new_page(viewport=dict(width=1440,height=1060),device_scale_factor=1.5)
 p.route('**/*',route)
 for theme in ['light','dark']:
  p.add_init_script('localStorage.th_theme="'+theme+'"')
  p.goto('http://localhost/');p.wait_for_timeout(4800)
  p.screenshot(path='assets/'+theme+'.png')
  if theme=='light':
   p.get_by_text('AI 语义',exact=True).first.click(timeout=2000)
   p.locator('input').first.fill('免费的开源图标');p.mouse.move(0,0);p.wait_for_timeout(1900)
   p.screenshot(path='assets/ai.png')
 br.close()
