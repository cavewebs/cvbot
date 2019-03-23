<?php
defined('BASEPATH') or die('');
date_default_timezone_set('Africa/Lagos');

use Embed\Embed;

class Cv_editor_model extends Main_Model {
  public function __construct(){
    parent::__construct();
     $this->load->helper('date');
       $this->load->database();
}
 
 public function reset() {
    $code = $this->input->post('code', true);
    $password = hash('ripemd128', $this->input->post('password', true));
    $email_query = $this->db->query("SELECT * FROM users WHERE user_code='$code'");
    $email_result = $email_query->row_array();
    $email = $email_result['user_email'];
    
    $query = $this->db->query("UPDATE users SET user_pswd='$password', user_code=0 WHERE user_email='$email'");
    if($query) {
      return true;
     } 
      else {return false;}
  }

 

   public function get_competitions() {
   $comps = $this->db->query("SELECT competitions.com_id, competitions.com_c_id, competitions.com_name, countries.c_id, countries.c_name FROM competitions, countries WHERE competitions.com_c_id = countries.c_id AND competitions.com_status !='88' Order By competitions.com_id ASC")->result();
    // $this->db->order_by('com_name ASC, com_id ASC');
    // $comps = $this->db->get('competitions')->result();
 // var_dump($comps);
    return $comps; 
   }

   public function verify_code() {
      $this->load->helper('string');
      $this->load->library('email');
      $code = $this->input->post('message', true);
      $drow = $this->db->get_where('users', array('user_key' => $code))->row(); 
      if ($drow) { 
      $user_id = $drow->user_id;
      $key = random_string('alnum', 32);

      $query = $this->db->query('UPDATE users SET user_key="'.$key.'" WHERE user_id="'.$user_id.'"');
      if($query) {
        return true;} 
        else {return false;}
      } 
        else {return false;}
  }
}