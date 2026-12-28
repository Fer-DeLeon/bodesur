import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListadoMesas } from './listado-mesas';

describe('ListadoMesas', () => {
  let component: ListadoMesas;
  let fixture: ComponentFixture<ListadoMesas>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListadoMesas],
    }).compileComponents();

    fixture = TestBed.createComponent(ListadoMesas);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
