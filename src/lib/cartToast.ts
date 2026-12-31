import Swal from 'sweetalert2';

/** Aviso breve arriba de la pantalla: no bloquea la página ni mueve el contenido, a diferencia de una ventana. */
/** `added` es false cuando el carrito ya tiene todo el stock que queda. */
export function showAddedToCart(productName: string, added = true): void {
  void Swal.fire({
    toast: true,
    // Con un tip abierto, el aviso va adentro: el navegador muestra esa ventana por encima de todo.
    target: document.querySelector<HTMLElement>('dialog[open]') ?? 'body',
    position: 'top',
    icon: added ? 'success' : 'info',
    title: added ? 'Agregado al carrito' : 'No queda más stock',
    text: added ? productName : `Ya tenés en el carrito todo lo que queda de ${productName}.`,
    timer: added ? 1500 : 3000,
    showConfirmButton: false,
    width: 'min(92vw, 24rem)',
    customClass: { htmlContainer: 'break-words' },
  });
}
