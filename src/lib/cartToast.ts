import Swal from 'sweetalert2';

/** Aviso breve arriba de la pantalla: no bloquea la página ni mueve el contenido, a diferencia de una ventana. */
export function showAddedToCart(productName: string): void {
  void Swal.fire({
    toast: true,
    // Con un tip abierto, el aviso va adentro: el navegador muestra esa ventana por encima de todo.
    target: document.querySelector<HTMLElement>('dialog[open]') ?? 'body',
    position: 'top',
    icon: 'success',
    title: 'Agregado al carrito',
    text: productName,
    timer: 1500,
    showConfirmButton: false,
    width: 'min(92vw, 24rem)',
    customClass: { htmlContainer: 'break-words' },
  });
}
