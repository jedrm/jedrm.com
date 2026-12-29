import { TIMEOUT_MILLISECONDS, type Pokemon } from './pokeapi.ts';

let abandonPicture = () => {};

export function hidePicture(frame: HTMLElement) {
  abandonPicture();
  frame.replaceChildren(createHiddenMark());
}

// The frame keeps its question mark until the picture has loaded.
export function showPicture(frame: HTMLElement, { name, pictureAddress }: Pokemon) {
  if (!pictureAddress) {
    frame.replaceChildren(createMissingPictureNote());
    return;
  }
  const picture = document.createElement('img');
  const giveUp = () => {
    abandonPicture();
    frame.replaceChildren(createMissingPictureNote());
  };
  const timer = setTimeout(giveUp, TIMEOUT_MILLISECONDS);
  abandonPicture = () => {
    clearTimeout(timer);
    picture.onload = picture.onerror = null;
    // Otherwise the browser would answer the next request for this picture with the same stalled one.
    picture.removeAttribute('src');
  };
  picture.onload = () => {
    clearTimeout(timer);
    frame.replaceChildren(picture);
  };
  picture.onerror = giveUp;
  picture.alt = name;
  picture.src = pictureAddress;
}

function createHiddenMark(): HTMLElement {
  const mark = document.createElement('span');
  mark.className = 'hidden-mark';
  mark.ariaHidden = 'true';
  mark.textContent = '?';
  return mark;
}

function createMissingPictureNote(): HTMLElement {
  const note = document.createElement('p');
  note.textContent = 'The picture isn’t available right now.';
  return note;
}
