import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Propina } from './propina';

describe('Propina', () => {
  let component: Propina;
  let fixture: ComponentFixture<Propina>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Propina],
    }).compileComponents();

    fixture = TestBed.createComponent(Propina);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
