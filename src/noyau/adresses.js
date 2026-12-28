// L'adresse des fichiers de public/ (modèles, textures, images, vidéos, sons), avec l'empreinte de leur contenu : « modeles/kit.glb?v=1a2b3c4d ».
// Le navigateur garde ces fichiers une journée. Sans l'empreinte, une mise à jour mélangeait le nouveau code et les anciens modèles, et le jeu ne démarrait plus.
import * as THREE from 'three';
import contenu from 'virtual:contenu';

/** L'adresse complète d'un fichier de public/. Une adresse inconnue (blob, data) ressort telle quelle. */
export const adresse = (chemin) => { const v = contenu.empreintes[chemin]; return v ? `${chemin}?v=${v}` : chemin; };

/** À donner à tout chargeur de Three.js : il ajoute l'empreinte tout seul. */
export const gestionnaire = new THREE.LoadingManager().setURLModifier(adresse);
