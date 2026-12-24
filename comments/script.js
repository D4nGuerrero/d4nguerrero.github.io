const comments = document.querySelector('.comments');

const users = [
  {
    name: 'Danny Guerrero',
    imgSrc: '3.webp',
  },
  {
    name: 'DD Kong',
    imgSrc: 'dd.png',
  },
  {
    name: 'Daffy Duck',
    imgSrc: 'daffy2.jpg',
  },
  {
    name: 'Jeffery',
    imgSrc: 'jeffery.jpg',
  },
  {
    name: 'Turtle',
  },
  {
    name: 'Mis Nalgas Apretadas',
  },
];

function Comment({ name: user, imgSrc, date }, text) {
  const comment = ce('div', 'comment');
  const avatar = ce('div', 'comment__avatar');
  const img = ce('img');
  img.src = imgSrc;

  avatar.append(img);
  comment.append(avatar);

  const commentMain = ce('div', 'comment__main');
  comment.append(commentMain);
  const commentHeader = ce('div', 'comment__header');
  const name = ce('span', 'name');
  name.textContent = user;
  commentHeader.append(name);
  const content = ce('div', 'comment__content');
  //   content.contentEditable = true;
  content.textContent = text;

  const commentFooter = ce('div', 'comment__footer');
  const like = ce('i', 'fas fa-thumbs-up like');
  const reply = ce('a', 'link-btn');
  reply.textContent = 'REPLY';

  const edit = ce('a', 'link-btn');
  edit.textContent = 'EDIT';
  edit.onclick = (e) => {
    const orig = edit.onclick;
    e.target.textContent = 'SAVE';
    content.contentEditable = true;
    edit.onclick = (e) => {
      e.target.textContent = 'EDIT';
      content.contentEditable = false;
      edit.onclick = orig;
    };
  };

  commentFooter.append(like, ' - ', reply, ' - ', edit);

  commentMain.append(commentHeader, content, commentFooter);

  return comment;
}

function ce(tagName, className) {
  const element = document.createElement(tagName);
  element.className = className;
  return element;
}

const form = document.querySelector('form');

form.onsubmit = function (e) {
  e.preventDefault();

  const text = new FormData(this).get('comment-input');
  if (text == '') return;

  comments.append(Comment(users[2], text));
  e.target.reset();
};
