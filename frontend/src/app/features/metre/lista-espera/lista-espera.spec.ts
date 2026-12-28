import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListaEspera } from './lista-espera';

describe('ListaEspera', () => {
  let component: ListaEspera;
  let fixture: ComponentFixture<ListaEspera>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaEspera],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaEspera);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
