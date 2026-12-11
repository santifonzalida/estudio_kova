import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { TEST_USER } from '../../../core/auth/testing';
import { Login } from './login';

describe('Login', () => {
  const auth = { login: vi.fn() };
  let router: Router;

  function setup(returnUrl: string | null = null) {
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(returnUrl ? { returnUrl } : {}) },
          },
        },
      ],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    return fixture;
  }

  function fill(fixture: ReturnType<typeof setup>, email: string, password: string) {
    const el = fixture.nativeElement as HTMLElement;
    const emailInput = el.querySelector<HTMLInputElement>('input[type=email]')!;
    const passInput = el.querySelector<HTMLInputElement>('input[type=password]')!;
    emailInput.value = email;
    emailInput.dispatchEvent(new Event('input'));
    passInput.value = password;
    passInput.dispatchEvent(new Event('input'));
  }

  const submit = async (fixture: ReturnType<typeof setup>) => {
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => auth.login.mockReset());

  it('no envía el formulario si es inválido', async () => {
    const fixture = setup();
    fill(fixture, 'no-es-email', '');
    await submit(fixture);

    expect(auth.login).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Ingresá un email válido');
  });

  it('con credenciales válidas va al returnUrl', async () => {
    auth.login.mockReturnValue(of(TEST_USER));
    const fixture = setup('/usuarios');
    fill(fixture, 'ana@mail.com', 'secreta');
    await submit(fixture);

    expect(auth.login).toHaveBeenCalledWith({
      email: 'ana@mail.com',
      password: 'secreta',
      recordar: true,
    });
    expect(router.navigateByUrl).toHaveBeenCalledWith('/usuarios');
  });

  it('ignora un returnUrl externo', async () => {
    auth.login.mockReturnValue(of(TEST_USER));
    const fixture = setup('//sitio-malicioso.com');
    fill(fixture, 'ana@mail.com', 'secreta');
    await submit(fixture);

    expect(router.navigateByUrl).toHaveBeenCalledWith('/admin');
  });

  it('muestra el error si las credenciales son incorrectas', async () => {
    auth.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    const fixture = setup();
    fill(fixture, 'ana@mail.com', 'mala');
    await submit(fixture);

    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role=alert]');
    expect(alert?.textContent).toContain('Email o contraseña incorrectos');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
