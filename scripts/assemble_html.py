"""Assemble the page: src/index.html + the stylesheet + the scripts + the dataset -> one HTML file.

usage: python3 scripts/assemble_html.py <index.html> <data.json> <out.html>

<data.json> is the dataset in plain (the local page) or the encrypted file (the published page).
The stylesheet is css/main.css and the scripts are the files listed in SCRIPTS, all next to the template. lock-preview-desktop.jpg and lock-preview-phone.jpg
are embedded as the blurred picture behind the lock card; without them the card just has a plain background. The page ships as one file, so
the `@import url("x.css") layer(name);` lines of main.css are replaced by the file's contents wrapped in `@layer name { ... }`.

The scripts are plain files that share one scope when they run together: they are joined in the order below (a file may use anything defined
in a file above it at load time; functions are called later, so they may call any file's functions). unlock.js comes last because it calls startApp().
"""
import base64
import os
import re
import sys

SCRIPTS = ["util.js", "theme.js", "catalog.js", "model.js", "map.js", "rail.js", "panel.js", "pages.js", "phone.js", "controls.js", "start.js", "unlock.js"]

PLACEHOLDERS = ("/*__CSS__*/", "/*__JS__*/", "/*__DATA__*/", "/*__PREVIEW_DESKTOP__*/", "/*__PREVIEW_PHONE__*/")


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def preview_uri(path):
    """The preview image as a data URI; an empty one if it has not been made yet."""
    if not os.path.exists(path):
        return "data:,"
    with open(path, "rb") as f:
        return "data:image/jpeg;base64," + base64.b64encode(f.read()).decode()


def inline_css(entry):
    """main.css with each layered @import replaced by the imported file's contents."""
    base = os.path.dirname(entry)

    def layered(match):
        body = read(os.path.join(base, match.group(1))).rstrip()
        return "@layer %s {\n%s\n}\n" % (match.group(2), body)

    return re.sub(r'@import\s+url\("([^"]+)"\)\s+layer\((\w+)\)\s*;\s*', layered, read(entry))


def main(template_path, data_path, out_path):
    template = read(template_path)
    here = os.path.dirname(os.path.abspath(template_path))
    script = "\n".join(read(os.path.join(here, "js", name)) for name in SCRIPTS)
    # keep verbatim text in the data from closing the script tag or opening a comment
    data = read(data_path).replace("</", "<\\/").replace("<!--", "<\\!--")
    assert all(p in template for p in PLACEHOLDERS), "the template is missing a placeholder"
    assert "</script" not in script, "a script must not close its own tag"
    page = (template.replace("/*__CSS__*/", inline_css(os.path.join(here, "css", "main.css")))
            .replace("/*__JS__*/", script).replace("/*__DATA__*/", data)
            .replace("/*__PREVIEW_DESKTOP__*/", preview_uri(os.path.join(here, "lock-preview-desktop.jpg")))
            .replace("/*__PREVIEW_PHONE__*/", preview_uri(os.path.join(here, "lock-preview-phone.jpg"))))
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(page)
    print("wrote %s | %.2f MB" % (out_path, len(page.encode("utf-8")) / 1e6))


if __name__ == "__main__":
    main(*sys.argv[1:4])
