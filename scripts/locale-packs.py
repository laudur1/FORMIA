"""Produce offline reviewable XLIFF batches for missing FORM LVDV locale strings.
No network access, no source code or account/project access.
Usage:
 python scripts/locale-packs.py create locale-source.review.json localization/locale-draft.json output_dir
 python scripts/locale-packs.py merge locale-source.review.json localization/locale-draft.json output.json translated1.xlf ...
Manually review generated source packs for private information before uploading.
"""
import argparse, json, pathlib, re, xml.etree.ElementTree as ET

LANGS = ('ar', 'ru', 'hi', 'zh-Hans', 'tr')
NS = 'urn:oasis:names:tc:xliff:document:1.2'
ET.register_namespace('', NS)
Q = lambda name: '{'+NS+'}'+name
PH = re.compile(r'\{\d+\}')
SENSITIVE = re.compile(r'\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|https?://|\b(?:password|token|secret|api[_ -]?key)\s*[:=]\s*\S{8,}|\b\d{8,}\b', re.I)
WITHHELD_IDS = {"753f061acf9517a1f29d0840","d7587844ef591d09848bf18d","ab9e73605e9d24d60167e4ba"}
XML_INVALID = re.compile(r'[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]')

def read(path):
    return json.loads(pathlib.Path(path).read_text(encoding='utf-8'))

def write(path, data):
    pathlib.Path(path).write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')

def placeholders(s):
    return sorted(PH.findall(s))

def add_inline(parent, text):
    parts=PH.split(text)
    marks=PH.findall(text)
    parent.text=parts[0]
    for i, mark in enumerate(marks):
        el=ET.SubElement(parent, Q('ph'), {'id':str(i+1), 'equiv-text':mark})
        el.text=mark
        el.tail=parts[i+1]

def get_inline_text(element):
    out=element.text or ''
    for child in element:
        if child.tag.rsplit('}',1)[-1] not in ('ph','x','g'):
            raise ValueError('Unexpected inline element in translated text.')
        val=child.get('equiv-text') or ''.join(child.itertext())
        out+=val+(child.tail or '')
    return out

def create(catalog, draft, directory):
    directory=pathlib.Path(directory);directory.mkdir(parents=True,exist_ok=True)
    withheld=set()
    counts={}
    for lang in LANGS:
        root=ET.Element(Q('xliff'), {'version':'1.2'})
        file=ET.SubElement(root,Q('file'),{'original':'FORM-LVDV-static-ui','source-language':'es','target-language':lang,'datatype':'plaintext'})
        body=ET.SubElement(file,Q('body'))
        n=0
        for row in catalog:
            key=row['id'];src=row['source']
            if draft.get(key,{}).get(lang):continue
            if key in WITHHELD_IDS or SENSITIVE.search(src) or XML_INVALID.search(src):
                withheld.add(key);continue
            unit=ET.SubElement(body,Q('trans-unit'),{'id':key})
            add_inline(ET.SubElement(unit,Q('source'),{'{http://www.w3.org/XML/1998/namespace}space':'preserve'}),src)
            ET.SubElement(unit,Q('target'),{'state':'new'})
            n+=1
        path=directory/f'form-lvdv-es-{lang}.xlf'
        ET.ElementTree(root).write(path,encoding='utf-8',xml_declaration=True)
        counts[lang]=n
    write(directory/'review-summary.json',{'pending_external_review':counts,'withheld_ids':sorted(withheld),'warning':'Review all source strings before external transfer. Withheld IDs require local translation.'})
    print(json.dumps({'queued':counts,'withheld_unique':len(withheld)},indent=2))

def merge(catalog,draft,out,paths):
    by_id={row['id']:row['source'] for row in catalog}
    added=0
    for path in paths:
        root=ET.parse(path).getroot()
        for file in root.findall(Q('file')):
            lang=file.get('target-language')
            if lang not in LANGS:raise ValueError('Unexpected target language: '+str(lang))
            for unit in file.iter(Q('trans-unit')):
                key=unit.get('id')
                if key not in by_id:raise ValueError('Unknown translation ID: '+str(key))
                src=unit.find(Q('source'));target=unit.find(Q('target'))
                if src is None or get_inline_text(src)!=by_id[key]:raise ValueError('Source mismatch: '+key)
                if target is None:continue
                text=get_inline_text(target)
                if not text.strip():continue
                if placeholders(text)!=placeholders(by_id[key]):raise ValueError('Placeholder mismatch: '+key)
                previous=draft.setdefault(key,{}).get(lang)
                if previous and previous!=text:raise ValueError('Translation conflict: '+key+' / '+lang)
                if not previous:draft[key][lang]=text;added+=1
    write(out,draft)
    complete=sum(all(draft.get(row['id'],{}).get(l) for l in LANGS) for row in catalog)
    print(json.dumps({'added':added,'complete_entries':complete,'catalog_entries':len(catalog)},indent=2))

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('mode',choices=('create','merge'))
p.add_argument('catalog')
p.add_argument('draft')
p.add_argument('destination')
p.add_argument('translated',nargs='*')
a=p.parse_args()
catalog=read(a.catalog)['entries'];draft=read(a.draft)
if a.mode=='create':create(catalog,draft,a.destination)
else:merge(catalog,draft,a.destination,a.translated)
