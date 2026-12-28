import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AltaEmpleadosComponent } from './alta-empleados';

describe('AltaEmpleadosComponent', () => {
  let component: AltaEmpleadosComponent;
  let fixture: ComponentFixture<AltaEmpleadosComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AltaEmpleadosComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AltaEmpleadosComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
