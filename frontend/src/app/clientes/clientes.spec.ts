import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClienteNoRegistradoComponent } from './clientes'; // <-- Importa desde clientes.ts

describe('ClienteNoRegistradoComponent', () => {
  let component: ClienteNoRegistradoComponent;
  let fixture: ComponentFixture<ClienteNoRegistradoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClienteNoRegistradoComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ClienteNoRegistradoComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
