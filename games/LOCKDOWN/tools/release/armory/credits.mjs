// Preserve attribution in the standalone HTML, including source and terms.
const terms={
  'CC BY 4.0':'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-NC 4.0':'https://creativecommons.org/licenses/by-nc/4.0/',
  'Sketchfab Standard':'https://sketchfab.com/licenses'
}
const models=[
  ['Glock 17 Gen 5','AisuruArmy','glock-17-gen-5-51edcfacee184a92a9a89674cdb33e18','Sketchfab Standard'],
  ['.38 Special Revolver','David Boese','38-special-revolver-3246c31648204534a2c6d671fe38452e','CC BY-NC 4.0'],
  ['FN-509 with tactical kit','rwroclav','fn-509-with-tactical-kit-cc72e04581874a2e930fbec019c82d61','CC BY 4.0'],
  ['Pistol 9mm Custom + accessories','~D-Try~','pistol-9mm-custom-7bb44ec1d8e14925aeebbfa8374b87cf','CC BY 4.0'],
  ['Colt 1911','Hung Do','colt-1911-e9c4fa703b6f4b388d84068c417da642','CC BY 4.0'],
  ['H&K MP7 A1','Steve Henry','hk-mp7-a1-27cd4b48fb14451c86adad4c559082d6','CC BY 4.0'],
  ['AR-15 SLR','JaumWF','ar-15-slr-6f06a4c596094f5ea2e7edb7735005c8','CC BY-NC 4.0'],
  ['Shotgun Benelli M4','drollShark','shotgun-benelli-m4-e0d23db5a8b64ff2980875834b425c4b','CC BY 4.0'],
  ['Dot Sight','KwintenH','dot-sight-8d530751bcfb41ce994cb42673ddfff7','CC BY 4.0'],
  ['FIXED JTH Scar Reflex Sight Attachment','Barcelo','fixed-jth-scar-reflex-sight-attachment-8100b54fcd7e4314b21e6e6e45cd1a31','CC BY 4.0'],
  ['Gm_mcdonalds','CHANO','gm-mcdonalds-fd96c0f20e994e7da4b5a44d62a9ef92','CC BY 4.0']
]
const link=(url,label)=>`<a href="${url}" target="_blank" rel="noopener">${label} ↗</a>`
export const credits=models.map(([title,author,slug,license])=>[
  link('https://sketchfab.com/3d-models/'+slug,title),
  author+' · '+link(terms[license],license)
])
