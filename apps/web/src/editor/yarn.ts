export const YARNS: [name: string, hex: string][] = [
  ['Xanh voi', '#6f90e8'],
  ['Hồng phấn', '#ffb3cd'],
  ['Trắng kem', '#f7f1ee'],
  ['Vàng bơ', '#ffd03b'],
  ['Cam cà rốt', '#f57c1f'],
  ['Đỏ san hô', '#ef6a5b'],
  ['Nâu gấu', '#b9774a'],
  ['Xanh lá non', '#8cc06a'],
  ['Tím khoai', '#a78bdc'],
  ['Xám ghi', '#9a9db0'],
  ['Đen than', '#34324a'],
  ['Be bánh quy', '#f3cfa6'],
]

export const yarnName = (hex: string) => YARNS.find((yarn) => yarn[1] === hex)?.[0] ?? 'Màu tự chọn'
