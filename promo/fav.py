import json,subprocess,concurrent.futures,pathlib
items=json.load(open('bookmarks.json',encoding='utf8'))['items']
def get(x):
 u=x['favicon']
 if u.startswith('https://'):
  subprocess.run(['curl.exe','-fsSL','--max-time','10',u,'-o','assets/f%d'%x['id']])
with concurrent.futures.ThreadPoolExecutor(10) as ex: list(ex.map(get,items))
