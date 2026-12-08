import type { CategoryColor } from '@/types';

export interface Tip {
  id: string;
  topic: string;
  color: CategoryColor;
  title: string;
  summary: string;
  steps: string[];
  videoUrl?: string;
  poster?: string;
  relatedProduct?: string;
  featured?: boolean;
}

export const TIPS: Tip[] = [
  {
    id: 'vidrios-sin-marcas',
    topic: 'Vidrios',
    color: 'blue',
    title: '3 pasos para vidrios sin marcas',
    summary: 'Cómo dejar ventanas y espejos brillantes sin vetas.',
    steps: [
      'Rociá el limpiavidrios sobre la superficie.',
      'Pasá un paño limpio en forma de S, de arriba hacia abajo.',
      'Secá con un paño seco para que no queden marcas.',
    ],
    relatedProduct: 'limpiavidrios',
    featured: true,
  },
  {
    id: 'pisos-sin-residuos',
    topic: 'Pisos',
    color: 'teal',
    title: 'Pisos limpios sin residuos',
    summary: 'La cantidad justa de producto y cómo pasar el trapo.',
    steps: [
      'Diluí el producto en agua tibia en la proporción que indica la etiqueta.',
      'Pasá el trapo bien escurrido por sectores, sin empapar el piso.',
      'Dejá secar al aire, o pasá un trapo seco en pisos delicados.',
    ],
    relatedProduct: 'piso',
  },
  {
    id: 'grasa-de-cocina',
    topic: 'Cocina',
    color: 'amber',
    title: 'Cómo sacar la grasa de la cocina',
    summary: 'Hornallas, azulejos y mesadas sin esfuerzo.',
    steps: [
      'Rociá el desengrasante sobre la zona con grasa.',
      'Dejá actuar unos minutos, según indique la etiqueta.',
      'Frotá con la esponja y enjuagá con agua.',
    ],
    relatedProduct: 'desengrasante',
  },
  {
    id: 'inodoro-limpio',
    topic: 'Baño',
    color: 'purple',
    title: 'Inodoro limpio en pocos pasos',
    summary: 'Cómo aplicar el gel para que llegue bajo el borde.',
    steps: [
      'Aplicá el gel bajo el borde del inodoro.',
      'Dejalo actuar el tiempo que indica la etiqueta.',
      'Cepillá y descargá el agua.',
    ],
    relatedProduct: 'inodoro',
  },
  {
    id: 'lavar-vajilla',
    topic: 'Cocina',
    color: 'amber',
    title: 'Lavar la vajilla sin gastar de más',
    summary: 'Cuánto detergente usar y en qué orden lavar.',
    steps: [
      'Poné en la esponja la cantidad que indica la etiqueta.',
      'Lavá primero lo menos sucio, como vasos, y al final ollas y sartenes.',
      'Enjuagá bien con agua.',
    ],
    relatedProduct: 'detergente',
  },
  {
    id: 'esponja-doble-faz',
    topic: 'Cocina',
    color: 'amber',
    title: 'Cada lado de la esponja, su uso',
    summary: 'Para qué sirve la cara suave y la de fibra.',
    steps: [
      'Usá la cara suave para vasos, platos y superficies delicadas.',
      'Usá la cara de fibra para ollas y suciedad pegada.',
      'Evitá la fibra en superficies antiadherentes o que se rayan.',
      'Enjuagala y escurrila después de cada uso, y cambiala cuando se desgaste.',
    ],
    relatedProduct: 'esponja',
  },
];

export const SAFETY_RULES = [
  'Leé la etiqueta y seguí la dilución indicada.',
  'No mezcles productos entre sí, en especial lavandina con otros limpiadores.',
  'Ventilá el ambiente mientras limpiás.',
  'Usá guantes si la etiqueta lo indica.',
  'Guardalos en su envase original, lejos de niños y mascotas.',
];
