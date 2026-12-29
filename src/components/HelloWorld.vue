<template>
<!--  <h1>{{ msg }}</h1>-->
  <div>{{dd}}</div>
  <button @click="count++">count is: {{ count }}</button>
<!--  <p>Edit <code>components/HelloWorld.vue</code> to test hot module replacement.</p>-->

  <div>
    <div>过滤文章</div>
    <a-button @click="getData()" type="primary">Primary Button</a-button>

    <div>msg{{msg}}</div>
    <div>localMsg{{localMsg}}</div>
  </div>

</template>

<script>
export default {
  name: 'HelloWorld',
  props: {
    msg: String
  },
  data() {
    return {
      dd: '33',
      count: 0,
      localMsg: this.msg
    }
  },
  methods: {
    getData() {
      console.log(1)
      this.localMsg = 'test44'
      this.dd = 'test 33'
      this.$emit('update:msg', 'updatemsg33')
    }
  }
}
</script>
