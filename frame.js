var hljsTheme = document.documentElement.dataset.theme === 'dark' ? 'github-dark.min.css' : 'github.min.css';
document.writeln("<link id='hljs-theme' rel='stylesheet' href='https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/" + hljsTheme + "'>");
document.writeln("<script src='https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/highlight.min.js'></script>");
document.writeln("<script type='text/javascript'> document.querySelectorAll('code, div.code').forEach(el => { el.innerHTML = el.innerHTML.replace(/^\\n+|\\n+$/g, ''); hljs.highlightElement(el); }); </script>");
