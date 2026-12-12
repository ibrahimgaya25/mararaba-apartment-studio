import {createTour} from './tour.js';
import living from './visuals/living.jpg';
import principal from './visuals/bedroom.jpg';
import principalShower from './visuals/shower.jpg';
import kitchen from './visuals/kitchen.jpg';
import store from './visuals/store.jpg';
import second from './visuals/bed2.jpg';
import secondShower from './visuals/bath2.jpg';
import visitorWC from './visuals/wc.jpg';
import entry from './visuals/lobby1.jpg';
import landing from './visuals/lobby2.jpg';
import balcony from './visuals/balcony.jpg';

import livingWide from './visuals/living-wide.jpg';
import principalWide from './visuals/bedroom-wide.jpg';
import principalShowerWide from './visuals/shower-wide.jpg';
import secondWide from './visuals/bed2-wide.jpg';
import secondShowerWide from './visuals/bath2-wide.jpg';
import kitchenWide from './visuals/kitchen-wide.jpg';
import storeWide from './visuals/store-wide.jpg';
import visitorWCWide from './visuals/wc-wide.jpg';
import entryWide from './visuals/lobby1-wide.jpg';
import landingWide from './visuals/lobby2-wide.jpg';
import balconyWide from './visuals/balcony-wide.jpg';

const studies = [
  ['living', 'Living room', living, livingWide, 'An L-shaped sectional and woven rug facing the TV wall.'],
  ['kitchen', 'Kitchen', kitchen, kitchenWide, 'Sage cabinetry wraps around the compact kitchen.'],
  ['store', 'Store', store, storeWide, 'Open timber shelving in the kitchen store.'],
  ['bed1', 'Principal bedroom', principal, principalWide, 'One wardrobe and a seated dressing mirror flank the window.'],
  ['bath1', 'Principal shower room', principalShower, principalShowerWide, 'A walk-in shower with warm tile and dark fittings.'],
  ['bed2', 'Second bedroom', second, secondWide, 'Sage textiles and timber bedside tables in the second bedroom.'],
  ['bath2', 'Second shower room', secondShower, secondShowerWide, 'The second en-suite, with a walk-in shower and a high window.'],
  ['lobby1', 'Entry lobby', entry, entryWide, 'The entry passage and the partition beside the visitor WC.'],
  ['wc', 'Visitor WC', visitorWC, visitorWCWide, 'Compact toilet and wall-mounted handwash basin.'],
  ['lobby2', 'Bedroom lobby', landing, landingWide, 'Timber doorways connect the bedrooms to the interior passage.'],
  ['balcony', 'Balcony', balcony, balconyWide, 'A view along the covered balcony and metal railing.'],
];

export function initGallery() {
  const el = id => document.getElementById(id);
  const dialog = el('galleryDialog'), selector = el('studySelect');
  studies.forEach(([id, title]) => selector.add(new Option(title, id)));
  let angle = 'wide';
  const angleButtons = [...dialog.querySelectorAll('[data-angle]')];
  const tourRoot = el('photoTour');
  const tour = createTour(tourRoot, Object.fromEntries(studies.map(([id,name])=>[id,name])), (id,from)=>{
    show(studies.findIndex(study=>study[0]===id),from);
    tourRoot.querySelector('.tour-stage').focus({preventScroll:true});
  });
  dialog.addEventListener('close',()=>tour.stop());
  function show(index,from) {
    const [id, title, detail, wide, alt] = studies[index];
    const isWide = angle === 'wide', touring = angle === 'tour';
    el('studyPhoto').hidden = touring;
    tourRoot.hidden = !touring;
    if (touring) tour.load(id,from); else tour.stop();
    el('walkLabel').textContent = touring ? 'Walk freely in 3D' : 'Walk this space';
    angleButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.angle === angle)));
    selector.selectedIndex = index;
    el('studyCount').textContent = (index + 1) + ' / ' + studies.length;
    el('studyPhoto').src = isWide ? wide : detail;
    el('studyPhoto').alt = title + (isWide ? ', wide view. ' : ', detail view. ') + alt;
    el('studyCaption').textContent = touring ? 'Drag or use the arrow keys to look around. Select a doorway to move.' : id === 'balcony'
      ? 'Concept view. Balcony details and the outlook are illustrative.'
      : 'Concept view of the proposed finishes. The 3D walkthrough shows your current edits.';
  }
  function open(id) {
    show(Math.max(0, studies.findIndex(study => study[0] === id)));
    if (!dialog.open) dialog.showModal();
  }
  angleButtons.forEach(button => {
    button.onclick = () => { angle = button.dataset.angle; show(selector.selectedIndex); };
  });
  selector.onchange = () => show(selector.selectedIndex);
  function step(by) { show((selector.selectedIndex + by + studies.length) % studies.length); }
  el('prevStudy').onclick = () => step(-1);
  el('nextStudy').onclick = () => step(1);
  el('gallery').onclick = () => open(el('roomSelect').value);
  function openLinkedView() {
    const match = location.hash.match(/^#(?:interior|house|apartment)-renders(?:\/([a-z0-9]+))?(?:\/(wide|detail|tour))?$/);
    if (match) {
      angle = match[2] || 'detail';
      open(match[1] === 'exterior' ? 'balcony' : match[1] || el('roomSelect').value);
    }
  }
  window.addEventListener('hashchange', openLinkedView);
  openLinkedView();
}
