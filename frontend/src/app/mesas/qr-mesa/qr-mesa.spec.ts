import { ComponentFixture, TestBed } from '@angular/core/testing';
import { QrMesa } from './qr-mesa';

describe('QrMesa', () => {
  let component: QrMesa;
  let fixture: ComponentFixture<QrMesa>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QrMesa],
    }).compileComponents();

    fixture = TestBed.createComponent(QrMesa);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
