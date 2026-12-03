import type { CategoryId, Product } from '@/types';

/** [categoría, nombre, modelo, código, presentación, precio, descuento %, descripción] */
type Row = [CategoryId, string, string, string, string, number, number, string];

// Precios y modelos de ejemplo: reemplazalos por los reales.
const ROWS: Row[] = [
  ['pisos', 'Limpiador de pisos lavanda', 'PL-100', '1001', 'Botella 900 ml', 2890, 0, 'Aroma persistente, apto para cerámica, porcelanato y vinílico.'],
  ['pisos', 'Limpiador de pisos concentrado', 'PL-200', '1002', 'Bidón 5 L', 9450, 15, 'Rinde hasta 5 veces más. Dilución recomendada 1:20.'],
  ['pisos', 'Cera acrílica autobrillante', 'CA-310', '1003', 'Bidón 5 L', 14900, 0, 'Brillo duradero para pisos de madera y cerámicos.'],
  ['pisos', 'Limpiavidrios multiuso con gatillo', 'LV-120', '1004', 'Gatillo 500 ml', 2350, 0, 'Sin vetas ni residuos. Para vidrios, espejos y acero.'],
  ['pisos', 'Desengrasante industrial', 'DI-450', '1005', 'Bidón 5 L', 11200, 10, 'Para talleres, cocinas industriales y superficies muy sucias.'],

  ['banos', 'Limpiador de baños con cloro gel', 'LB-210', '2001', 'Botella 750 ml', 3150, 0, 'Elimina sarro, hongos y manchas en azulejos y sanitarios.'],
  ['banos', 'Antisarro para grifería', 'AS-220', '2002', 'Gatillo 500 ml', 2990, 0, 'Devuelve el brillo a canillas, mamparas y acero.'],
  ['banos', 'Gel para inodoros', 'GI-230', '2003', 'Botella 650 ml', 2480, 20, 'Cuello angosto para llegar bajo el borde. Desinfecta y perfuma.'],
  ['banos', 'Destapacañerías líquido', 'DC-240', '2004', 'Botella 1 L', 4100, 0, 'Acción rápida sobre grasa y residuos orgánicos.'],
  ['banos', 'Pastillas para depósito', 'PD-250', '2005', 'Pack x 3', 3600, 0, 'Limpieza y aroma en cada descarga.'],

  ['cocina', 'Detergente concentrado limón', 'DT-300', '3001', 'Botella 750 ml', 2790, 0, 'Desengrasa con poca cantidad. Dermatológicamente testeado.'],
  ['cocina', 'Detergente en polvo lavavajillas', 'DL-310', '3002', 'Caja 1 kg', 6200, 0, 'Para lavavajillas automático. Incluye abrillantador.'],
  ['cocina', 'Limpiador de hornos y parrillas', 'LH-320', '3003', 'Gatillo 500 ml', 4350, 0, 'Fórmula en espuma para grasa quemada.'],
  ['cocina', 'Esponja doble faz', 'ED-330', '3004', 'Pack x 6', 2100, 0, 'Fibra suave y fibra verde para ollas y sartenes.'],
  ['cocina', 'Lavandina concentrada', 'LC-340', '3005', 'Botella 1 L', 1650, 0, 'Blanquea y desinfecta. Uso doméstico e institucional.'],

  ['ropa', 'Jabón líquido para ropa', 'JL-400', '4001', 'Doypack 3 L', 7900, 12, 'Apto lavarropas automático y lavado a mano.'],
  ['ropa', 'Jabón en polvo máxima espuma', 'JP-410', '4002', 'Bolsa 3 kg', 8650, 0, 'Quita manchas difíciles en frío o caliente.'],
  ['ropa', 'Suavizante floral', 'SU-420', '4003', 'Doypack 3 L', 5400, 0, 'Suavidad y fragancia duraderas.'],
  ['ropa', 'Quitamanchas oxigenado', 'QM-430', '4004', 'Frasco 450 g', 3750, 0, 'Para ropa blanca y de color, sin dañar las fibras.'],
  ['ropa', 'Perfumina textil', 'PT-440', '4005', 'Gatillo 400 ml', 2650, 0, 'Refresca ropa, cortinas y tapizados.'],

  ['utensilios', 'Trapeador de microfibra', 'TM-500', '5001', 'Cabezal 40 cm', 3200, 0, 'Alta absorción, lavable hasta 200 veces.'],
  ['utensilios', 'Balde exprimidor 12 L', 'BE-510', '5002', '12 L con escurridor', 9800, 0, 'Pedal de exprimido y rueditas.'],
  ['utensilios', 'Escoba de cerdas suaves', 'ES-520', '5003', 'Cabo telescópico', 4200, 0, 'Para interior, sin rayar pisos delicados.'],
  ['utensilios', 'Pala y cepillo set', 'PC-530', '5004', 'Set 2 piezas', 3500, 0, 'Pala con labio de goma y cepillo de mano.'],
  ['utensilios', 'Guantes de látex reforzados', 'GL-540', '5005', 'Talle M, L, XL', 1900, 0, 'Interior flocado antideslizante. Par.'],
  ['utensilios', 'Paño multiuso de microfibra', 'PM-550', '5006', 'Pack x 5', 2900, 0, 'Sin pelusa. Cinco colores para zonas distintas.'],

  ['papel', 'Papel higiénico hoja doble', 'PH-600', '6001', 'Pack x 30 rollos', 11800, 10, 'Hoja doble, 30 m por rollo.'],
  ['papel', 'Rollo de cocina', 'RC-610', '6002', 'Pack x 6', 4500, 0, 'Alta absorción, 80 paños por rollo.'],
  ['papel', 'Servilletas de papel', 'SP-620', '6003', 'Pack x 500', 2750, 0, 'Servilleta de 24×24 cm. Ideal gastronomía.'],
  ['papel', 'Bolsas de residuos 50×70', 'BR-630', '6004', 'Pack x 30', 2300, 0, 'Espesor reforzado, 20 micrones.'],
  ['papel', 'Bolsas de residuos consorcio', 'BR-640', '6005', 'Pack x 10', 3100, 0, '90×120 cm, 30 micrones. Para volúmenes grandes.'],

  ['desinfeccion', 'Alcohol en gel', 'AG-700', '7001', 'Botella 500 ml', 2950, 0, 'Higienizante de manos con glicerina.'],
  ['desinfeccion', 'Alcohol 70% líquido', 'AL-710', '7002', 'Botella 1 L', 2600, 0, 'Para superficies y objetos de uso frecuente.'],
  ['desinfeccion', 'Desinfectante aerosol', 'DA-720', '7003', 'Aerosol 360 ml', 3400, 18, 'Desinfecta y elimina olores en segundos.'],
  ['desinfeccion', 'Amonio cuaternario', 'AC-730', '7004', 'Bidón 5 L', 13900, 0, 'Desinfectante de uso profesional para superficies.'],
  ['desinfeccion', 'Jabón líquido de manos', 'JM-740', '7005', 'Doypack 1 L', 3800, 0, 'Aroma neutro y pH balanceado.'],
  ['desinfeccion', 'Barbijos descartables', 'BD-750', '7006', 'Caja x 50', 4200, 0, 'Tres capas, con elástico y clip nasal.'],

  ['piscina', 'Cloro granulado para piscinas', 'CG-800', '8001', 'Bolsa 5 kg', 11200, 0, 'Para desinfección y mantenimiento del agua.'],
  ['piscina', 'Kit de prueba de cloro y pH', 'KP-810', '8002', 'Kit completo', 6500, 0, 'Incluye reactivos y comparador de colores.'],
  ['piscina', 'Floculante líquido', 'FL-820', '8003', 'Botella 1 L', 4800, 0, 'Acelera la sedimentación de partículas en suspensión.'],
  ['piscina', 'Red para limpieza de superficie', 'RS-830', '8004', 'Red con mango telescópico', 3900, 0, 'Para retirar hojas e insectos del agua.'],
  ['piscina', 'Cepillo para paredes y fondo', 'CB-840', '8005', 'Cepillo con cerdas resistentes', 5200, 0, 'Ideal para eliminar algas y suciedad adherida.'],

  ['venenos', 'Insecticida en aerosol', 'IA-900', '9001', 'Aerosol 360 ml', 3200, 0, 'Elimina moscas, mosquitos y cucarachas.'],
  ['venenos', 'Cebo para cucarachas', 'CC-910', '9002', 'Caja x 6 unidades', 2800, 0, 'Gel listo para usar, atrayente y efectivo.'],
  ['venenos', 'Cebo para ratas y ratones', 'CR-920', '9003', 'Bolsa x 500 g', 4500, 0, 'Bloque de cebo envenenado, seguro para uso doméstico.'],
  ['venenos', 'Insecticida líquido concentrado', 'IL-930', '9004', 'Botella 1 L', 5200, 0, 'Diluir según indicaciones para uso en interiores y exteriores.'],
];

export const PRODUCTS: Product[] = ROWS.map(
  ([category, name, model, code, size, price, discount, description]) => ({
    id: code,
    category,
    name,
    model,
    code,
    size,
    price,
    discount,
    description,
  }),
);
